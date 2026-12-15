#!/bin/bash
# AGY 中文状态栏 v5：Bash 3.2+ / jq 1.6+，Gemini 额度及采样输出速率，无网络访问。
set -euo pipefail

if ! command -v jq >/dev/null 2>&1; then
  printf '%s\n' 'AGY | 缺少 jq'
  exit 0
fi

# 每次调用只接收一次 stdin；采样和渲染分别使用 jq。
INPUT_JSON=$(cat)
umask 077

# 采样缓存：只存时间、累计输出 Token、上次速率及活动状态。
# 不存储完整 JSON、邮箱、对话内容或认证信息。
# 仅保存累计计数和时间；速率为上报区间平均值，并非模型解码速度。
get_rate() {
  local metadata sid count now_ms busy cache file tmp
  local base_ms old_count rate rate_ms last_ms last_busy_ms
  local dt delta age elapsed result next_count
  if ! metadata=$(printf '%s\n' "$INPUT_JSON" | jq -er '
    if type != "object" then empty else . end
    | (.conversation_id // "") as $cid
    | (if ($cid|type)=="string" and $cid!="" then $cid else .session_id end) as $id
    | (.context_window | if type=="object" then .total_output_tokens else null end) as $n
    | select(($id|type)=="string" and ($id|test("^[A-Za-z0-9_-]{1,128}$")))
    | select(($n|type)=="number" and $n>=0 and $n<=1000000000000 and ($n|floor)==$n)
    | .agent_state as $state
    | [$id, ($n|tostring), (now*1000|floor|tostring),
        (if (["working","thinking","tool_use","reviewing"]|index($state))!=null then "1" else "0" end)]
    | @tsv
  ' 2>/dev/null); then
    printf '%s' '暂无有效计数或会话ID'; return 0
  fi
  IFS=$'\t' read -r sid count now_ms busy <<< "$metadata"
  [[ $sid =~ ^[A-Za-z0-9_-]{1,128}$ && $count =~ ^(0|[1-9][0-9]{0,12})$ && $now_ms =~ ^[1-9][0-9]{0,14}$ && $busy =~ ^[01]$ ]] || { printf '%s' '数据异常'; return 0; }
  cache="$HOME/.gemini/antigravity-cli/.statusline-rate-v5"
  if [[ ! -d $cache ]]; then mkdir -m 700 "$cache" 2>/dev/null || { printf '%s' '缓存不可用'; return 0; }; fi
  if [[ -L $cache || ! -d $cache || ! -O $cache ]]; then printf '%s' '缓存不可用'; return 0; fi
  chmod 700 "$cache" 2>/dev/null || { printf '%s' '缓存不可用'; return 0; }
  file="$cache/$sid.sample"
  if [[ -L $file || ( -e $file && ( ! -f $file || ! -O $file ) ) ]]; then printf '%s' '缓存不可用'; return 0; fi
  base_ms=0 old_count=$count rate=-1 rate_ms=0 last_ms=0 last_busy_ms=0
  if [[ -f $file ]]; then
    read -r base_ms old_count rate rate_ms last_ms last_busy_ms < "$file" || true
  fi
  if ! [[ $base_ms =~ ^(0|[1-9][0-9]{0,14})$ && $old_count =~ ^(0|[1-9][0-9]{0,12})$ && $rate =~ ^(-1|0|[1-9][0-9]{0,15})$ && $rate_ms =~ ^(0|[1-9][0-9]{0,14})$ && $last_ms =~ ^(0|[1-9][0-9]{0,14})$ && $last_busy_ms =~ ^(0|[1-9][0-9]{0,14})$ ]] || (( now_ms < last_ms || now_ms < base_ms || now_ms < rate_ms || now_ms < last_busy_ms || count < old_count )); then
    base_ms=0 old_count=$count rate=-1 rate_ms=0 last_ms=0 last_busy_ms=0
  fi
  # 若上次采样已很久未发生，不把终端关闭期间计入输出速率。
  # 连续收到无增量的采样时，不重置基线（即使超过 30 秒）。
  if (( last_ms > 0 && now_ms-last_ms > 900000 )); then base_ms=0; fi
  # 空闲超过 15 秒后，不再把旧执行区间用于新上报。
  if (( last_busy_ms > 0 && now_ms-last_busy_ms > 15000 && last_ms > last_busy_ms )); then base_ms=0; fi
  delta=$((count-old_count)); next_count=$old_count
  if (( base_ms > 0 && delta > 0 )); then
    dt=$((now_ms-base_ms))
    if (( dt >= 1000 )); then
      rate=$(( (delta*10000 + dt/2)/dt ))
      rate_ms=$now_ms
      base_ms=$now_ms
      next_count=$count
    fi
    # 不足 1 秒的增量保留到下一次采样，避免极短区间尖峰。
  elif (( base_ms == 0 )); then
    next_count=$count
    if [[ $busy == 1 ]]; then base_ms=$now_ms; fi
  fi
  if [[ $busy == 1 ]]; then last_busy_ms=$now_ms; fi
  if (( rate >= 0 && rate_ms > 0 )); then
    age=$(( (now_ms-rate_ms)/1000 ))
    if (( age >= 3600 )); then elapsed="$((age/3600))小时$((age%3600/60))分"
    elif (( age >= 60 )); then elapsed="$((age/60))分$((age%60))秒"
    else elapsed="${age}秒"; fi
    result="≈ $((rate/10)).$((rate%10)) tok/s（${elapsed}前）"
  elif [[ $busy == 1 ]]; then
    if (( base_ms > 0 )); then result="未收到有效增量（$(( (now_ms-base_ms)/1000 ))秒）"
    else result='等待首次计数'; fi
  else result='暂无有效上报速率'; fi
  if tmp=$(mktemp "$cache/.sample.XXXXXXXX" 2>/dev/null); then
    if ! { printf '%s %s %s %s %s %s\n' "$base_ms" "$next_count" "$rate" "$rate_ms" "$now_ms" "$last_busy_ms" > "$tmp" && mv -f "$tmp" "$file"; } 2>/dev/null; then
      rm -f "$tmp" 2>/dev/null || true
    fi
  fi
  printf '%s' "$result"
}

RATE=$(get_rate)

if ! OUTPUT=$(printf '%s\n' "$INPUT_JSON" | jq -er --arg rate "$RATE" '
  def obj: if type == "object" then . else {} end;
  def txt:
    if type == "string" then
      gsub("[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]"; "") | .[0:128]
    else "" end;
  def val($fallback): txt | if length == 0 then $fallback else . end;
  def nonneg: type == "number" and . >= 0 and . <= 1000000000000;
  def commas:
    if nonneg then floor | tostring | explode | reverse | [range(0;length) as $i | if $i > 0 and $i % 3 == 0 then (44, .[$i]) else .[$i] end] | reverse | implode
    else "未知" end;
  def duration:
    if nonneg then floor as $s
      | ($s / 86400 | floor) as $d
      | (($s % 86400) / 3600 | floor) as $h
      | (($s % 3600) / 60 | floor) as $m
      | if $d > 0 then "\($d)天\($h)小时\($m)分钟"
        elif $h > 0 then "\($h)小时\($m)分钟"
        elif $m > 0 or $s == 0 then "\($m)分钟"
        else "\($s)秒" end
    else "未知" end;
  # 中文/常见宽字符按两列计；常见组合标记按零列计。
  def cw:
    if (. >= 768 and . <= 879) or (. >= 65024 and . <= 65039) then 0
    elif (. >= 4352 and . <= 4447) or (. >= 11904 and . <= 42191) or (. >= 44032 and . <= 55203) or (. >= 63744 and . <= 64255) or (. >= 65040 and . <= 65049) or (. >= 65072 and . <= 65135) or (. >= 65281 and . <= 65376) or (. >= 65504 and . <= 65510) or (. >= 127744 and . <= 129791) or (. >= 131072 and . <= 262141) then 2 else 1 end;
  def width: explode | map(cw) | add // 0;
  def cut($n):
    if width <= $n then .
    elif $n <= 3 then "." * $n
    else (reduce (explode[]) as $c ({chars:[],w:0,stop:false};
      if .stop then . elif .w + ($c|cw) > ($n-3) then .stop=true
      else .chars += [$c] | .w += ($c|cw) end) | .chars | implode) + "..." end;
  def pad($n): cut($n) | . + (" " * ($n - width));
  def right($n): (" " * ([0,$n-width]|max)) + .;
  def paint($c): "\u001b[\($c)m" + . + "\u001b[0m";
  def item($s;$c): {s:$s,c:$c};
  def lines($items;$w):
    reduce $items[] as $i ({out:[],line:"",n:0};
      ($i.s | cut($w)) as $s | ($s|width) as $n | ($s|paint($i.c)) as $p
      | if .n == 0 then .line=$p | .n=$n
        elif .n+3+$n <= $w then .line += "   " + $p | .n += 3+$n
        else .out += [.line] | .line=$p | .n=$n end)
    | .out + (if .n>0 then [.line] else [] end);
  def ptext($p): if $p < 0 then "未知" else "\($p/10|floor).\($p%10)%" end;
  def tone($p;$remaining):
    if $p < 0 then 37 else (if $remaining then 1000-$p else $p end) as $risk
    | if $risk >= 850 then 91 elif $risk >= 600 then 93 else 92 end end;
  # 相同宽度的连续线条；只使用标准 ANSI 前景色，兼容 AGY 渲染器。
  def meter($name;$p;$remaining;$lw;$bw):
    (if $p < 0 then 0 else ($p*$bw/1000|round) end) as $filled
    | ($name|pad($lw)|paint(37)) + " "
      + (("━" * $filled)|paint(tone($p;$remaining)))
      + (("━" * ($bw-$filled))|paint(90)) + " "
      + (ptext($p)|right(6)|paint(tone($p;$remaining)));
  def pad2: tostring | if length < 2 then "0" + . else . end;
  # 与 IDE 状态卡片一致：进度条统一表示「剩余」；附加信息放得下就同行，否则换行缩进到数值列。
  def bar($p;$bw): (if $p < 0 then 0 else ($p*$bw/1000|round) end) as $f
    | (("━" * $f)|paint(tone($p;true))) + (("━" * ($bw-$f))|paint(90));
  def metered($name;$p;$meta;$lw;$bw;$pw;$mw;$w):
    ($name|pad($lw)|paint(37)) + " " + bar($p;$bw) + " "
      + ((if $p < 0 then "暂无数据" else "剩余 " + ptext($p) end)|right($pw)|paint(tone($p;true)))
      + (if $meta != "" and $mw > 0 and ($meta|width) <= $mw then " " + ($meta|paint(37)) else "" end),
    (if $meta != "" and ($mw == 0 or ($meta|width) > $mw) then ((" " * ($lw+1)) + $meta | cut($w) | paint(37)) else empty end);
  def plain($name;$value;$c;$lw;$w): ($name|pad($lw)|paint(37)) + " " + ($value|cut([$w-$lw-1,4]|max)|paint($c));
  # 5 小时显示倒计时，每周显示具体日期，与 IDE 状态卡片相同。
  def resetmeta($q;$weekly):
    if ($q.reset_in_seconds|nonneg) then
      # jq 的分解时间顺序为 [年, 月(0 起), 日, 时, 分, 秒, ...]
      if $weekly then ((now + $q.reset_in_seconds) | localtime | "\(.[1]+1)月\(.[2])日 \(.[3]|pad2):\(.[4]|floor|pad2) 重置")
      else ($q.reset_in_seconds|duration) + "后重置" end
    elif ($q.reset_time|txt) != "" then "重置: " + ($q.reset_time|txt)
    else "" end;
  if type != "object" then error("invalid payload") else . end
  | . as $d | (.context_window|obj) as $c | (.model|obj) as $m
  | (.workspace|obj) as $ws | (.vcs|obj) as $v
  | (if (.terminal_width|nonneg) and .terminal_width >= 20 then ([.terminal_width|floor, 160]|min)-2 else 78 end) as $w
  | (if $w >= 28 then 8 else 6 end) as $lw
  | 11 as $pw
  | (if $w >= 90 then 26 else 0 end) as $mw
  | ([$w - $lw - $pw - 2 - (if $mw > 0 then $mw + 1 else 0 end), 4]|max) as $bw
  | (if .tool_confirmation_pending == true then "等待授权" else ({idle:"就绪",thinking:"思考中",working:"执行中",tool_use:"调用工具",reviewing:"审查中",authenticating:"认证中",initializing:"初始化",error:"异常"}[.agent_state|txt] // "未知状态") end) as $state
  | (if $state == "未知状态" then 37 elif $state == "异常" then 91 elif (["等待授权","审查中","认证中"]|index($state)) != null then 93 else 92 end) as $sc
  | (($m.display_name|txt) | if length > 0 then . else ($m.id|val("未选择模型")) end) as $model
  | ({minimal:"最低",low:"低",medium:"中",high:"高",max:"最高"}[$m.effort|txt] // "") as $effort
  | (if $effort == "" then $model else ($model|sub(" \\((Minimal|Low|Medium|High|Max)\\)$";"";"i")) + "（" + $effort + "）" end) as $modelname
  | (if ($ws.project_dir|txt) != "" then $ws.project_dir elif ($ws.current_dir|txt) != "" then $ws.current_dir else .cwd end | txt | split("/") | map(select(length>0)) | last // "") as $project
  | ($v.branch|txt) as $branch
  | (if (.sandbox|obj).enabled == true then "开启" elif (.sandbox|obj).enabled == false then "关闭" else "未知" end) as $sandbox
  | ({"accept-edits":"接受编辑",auto:"自动",plan:"计划",default:"默认"}[(.cycle_mode // "default")|txt] // "未知") as $mode
  | (if ($c.context_window_size|nonneg) and $c.context_window_size > 0 and ($c.used_percentage|nonneg) and $c.used_percentage <= 100 then ($c.used_percentage*10|round) else -1 end) as $pct
  | (if $pct >= 0 then 1000 - $pct else -1 end) as $ctxleft
  # 负载只给百分比与窗口大小，已用量据此估算，因此带「≈」。
  | (if $pct >= 0 then "已用 ≈" + ($c.context_window_size*$pct/1000|round|commas) + " / " + ($c.context_window_size|commas) else "" end) as $ctxmeta
  | ((.conversation_id|txt) | if length > 0 then . else ($d.session_id|val("未知")) end) as $sid
  | (if (.subagents|type) == "array" then .subagents else [] end) as $agents
  | (($agents|map(select(type=="object" and .status=="running"))|length)|tostring) as $running
  | ($agents|length|tostring) as $total
  | (.quota|obj) as $quota
  # 仅保留 Gemini 额度；周限优先使用 gemini-weekly，兼容 Gemini。
  | ([
      {name:"5 小时", value:$quota["gemini-5h"]},
      {name:"每周", value:(
        [$quota["gemini-weekly"], $quota["Gemini"]]
        | map(select(type=="object") | select(.disabled!=true))
        | first // null
      )}
    ] | map(select(.value|type=="object") | select(.value.disabled!=true))) as $quotas
  | lines([item("● "+$state;$sc),item($modelname;96),item("订阅: "+(.plan_tier|val("未知"));93)] + (if (.version|txt)!="" then [item("v"+(.version|txt);37)] else [] end);$w)[],
    lines((if $project!="" then [item("项目: "+$project;95)] else [] end) + (if $branch!="" then [item("Git: "+$branch+(if $v.dirty==true then "*" else "" end);92)] else [] end) + [item("模式: "+$mode;93),item("沙箱: "+$sandbox;96)];$w)[],
    (("─"*$w)|paint(90)),
    plain("会话";$sid;37;$lw;$w),
    metered("上下文";$ctxleft;$ctxmeta;$lw;$bw;$pw;$mw;$w),
    plain("速度";$rate;96;$lw;$w),
    ((" " * ($lw+1)) + "累计输入 " + ($c.total_input_tokens|commas) + " · 累计输出 " + ($c.total_output_tokens|commas) | cut($w) | paint(37)),
    (if ($quotas|length)==0 then plain("额度";"Gemini 暂无数据";37;$lw;$w)
      else $quotas[] | .value as $q | .name as $name
        | (if ($q.remaining_fraction|nonneg) and $q.remaining_fraction<=1 then ($q.remaining_fraction*1000|round) else -1 end) as $p
        | if $p >= 0 then metered($name;$p;resetmeta($q;$name=="每周");$lw;$bw;$pw;$mw;$w)
          else plain($name;"剩余 "+(if ($q.remaining_amount|nonneg) then ($q.remaining_amount|tostring) else "未知" end)+(resetmeta($q;$name=="每周")|if .=="" then "" else "   "+. end);37;$lw;$w) end
      end),
    (("─"*$w)|paint(90)),
    lines([item("子代理: "+$running+"/"+$total;95),item("后台任务: "+((.task_count//0)|commas);96),item("产物: "+((.artifact_count//0)|commas);93),item("排队消息: "+((.pending_input_count//0)|commas);37)];$w)[]
' 2>/dev/null); then
  printf '%s\n' 'AGY | 状态数据暂不可用'
  exit 0
fi
printf '%s\n' "$OUTPUT"

