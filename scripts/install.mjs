import { dirname,join,resolve } from 'node:path';
import { fileURLToPath,pathToFileURL } from 'node:url';
import { confirmActivation, installPlugin } from '../lib/lifecycle.mjs';
const [major,minor]=process.versions.node.split('.').map(Number);
try{
  if(major<22||major===22&&minor<13)throw Error('需要 Node.js 22.13 或更高版本');
  const args=process.argv.slice(2),homeIndex=args.indexOf('--home');
  const result=await installPlugin({source:resolve(dirname(fileURLToPath(import.meta.url)),'..'),home:homeIndex>=0?args[homeIndex+1]:undefined});
  const home=homeIndex>=0?args[homeIndex+1]:undefined;
  // 用刚安装的那份代码计算 bundleHash，确认运行中的 sidecar 确实加载了新文件
  const bundleHash=await import(pathToFileURL(join(result.destination,'lib','native-host.mjs')).href).then(m=>m.nativeBundleHash()).catch(()=>undefined);
  const activation=await confirmActivation({home,version:result.version,bundleHash});
  if(args.includes('--json'))console.log(JSON.stringify({...result,activation}));
  else{
    console.log(`已安装 agy-tools ${result.version}`);
    if(activation.state==='active')console.log('已生效：Antigravity 已自动加载新版本，无需重启。');
    else if(activation.state==='pending')console.log(`新版本已启动，但界面尚未就绪${activation.reason?`：${activation.reason}`:'，请稍候或重新打开 Antigravity。'}`);
    else if(activation.state==='timeout')console.log('未能确认新版本已加载，请重新打开 Antigravity。');
    else if(activation.state==='stale')console.log('插件进程仍在运行旧代码，请重新打开 Antigravity。');
    else if(activation.state==='not-running')console.log('下次打开 Antigravity 时生效。冷启动无调试端口时，插件会自动带参数重启一次以建立注入通道（可在设置中关闭自动重启）。');
    // 未能确认生效时顺带体检，直接给出是哪个环节出了问题
    if(['pending','timeout','stale'].includes(activation.state)){
      try{
        const {runCheck,printReport}=await import('./compat-check.mjs');
        console.log('');
        printReport(await runCheck());
      }catch(error){console.log(`自动体检未能完成：${error.message}。可手动运行 node scripts/compat-check.mjs`);}
    }
  }
}catch(error){console.error('安装失败：'+error.message);process.exitCode=1;}
