import { homedir } from 'node:os';
import { join, posix } from 'node:path';

export function antigravityUserDataDir({ platform=process.platform, env=process.env, home=homedir() }={}) {
  if(env.ANTIGRAVITY_USER_DATA_DIR)return env.ANTIGRAVITY_USER_DATA_DIR;
  if(platform==='darwin')return posix.join(home,'Library','Application Support','Antigravity');
  return posix.join(env.XDG_CONFIG_HOME||posix.join(home,'.config'),'Antigravity');
}

export function devToolsPortFile(options={}) {
  const env=options.env||process.env;
  return options.portFile||env.ANTIGRAVITY_CDP_PORT_FILE||env.AGY_BROWSER_ACTIVE_PORT_FILE||
    posix.join(antigravityUserDataDir(options),'DevToolsActivePort');
}

export const pluginDataDir=()=>join(homedir(),'.gemini','antigravity','plugin_data','agy-powertools');
