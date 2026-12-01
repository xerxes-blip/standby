// Read-only survey of TapeOut processors on X Layer (cpuCount, names, fees, NAND supply). No keys needed.
// node scripts/probe-xlayer.mjs   (prints the first ~60 processors)
import { createPublicClient, http, parseAbi, formatEther } from 'viem';
const c = createPublicClient({ transport: http('https://rpc.xlayer.tech') });
const factory='0x1f09daefa827f02cbb40967cc91b259763760761';
const fAbi=parseAbi(['function cpuCount() view returns (uint256)','function cpuAt(uint256) view returns (address)','function deployFee() view returns (uint256)','function protocolFee() view returns (uint256)']);
const cAbi=parseAbi(['function name() view returns (string)','function transistors() view returns (address)','function nextId() view returns (uint256)','function TAPEOUT_FEE() view returns (uint256)','function circuitInfo(uint256) view returns (uint32,uint32,uint32,uint32)','function eval(uint256,bytes) view returns (bytes)','function netlist(uint256) view returns (bytes)']);
const tAbi=parseAbi(['function mintPrice() view returns (uint256)','function protocolFee() view returns (uint256)','function supplyCap() view returns (uint256)','function minted() view returns (uint256)','function creator() view returns (address)','function BEM() view returns (address)']);
console.log('chainId', await c.getChainId());
const n = await c.readContract({address:factory,abi:fAbi,functionName:'cpuCount'});
console.log('cpuCount', n);
for (const fn of ['deployFee','protocolFee']) { try { console.log(fn, formatEther(await c.readContract({address:factory,abi:fAbi,functionName:fn}))); } catch(e){console.log(fn,'ERR',e.shortMessage)} }
const rows=[];
for (let i=0n;i<n;i++){
  const a = await c.readContract({address:factory,abi:fAbi,functionName:'cpuAt',args:[i]});
  const r={i:Number(i),a};
  for (const fn of ['name','transistors','nextId','TAPEOUT_FEE']) { try { r[fn]=await c.readContract({address:a,abi:cAbi,functionName:fn}); } catch { r[fn]='ERR'; } }
  if (r.transistors!=='ERR') for (const fn of ['mintPrice','protocolFee','supplyCap','minted','BEM']) { try { r[fn]=await c.readContract({address:r.transistors,abi:tAbi,functionName:fn}); } catch { r[fn]='ERR'; } }
  rows.push(r);
  console.log(JSON.stringify(r,(k,v)=>typeof v==='bigint'?v.toString():v));
  if (i>60) break;
}
