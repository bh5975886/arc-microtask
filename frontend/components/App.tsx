"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther } from "viem";
import { ConnectButton } from "./ConnectButton";

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const ABI = [
  { name: "create", type: "function", stateMutability: "payable", inputs: [{ name: "title", type: "string" }, { name: "instructions", type: "string" }, { name: "rewardEach", type: "uint256" }, { name: "slots", type: "uint256" }], outputs: [] },
  { name: "submit", type: "function", stateMutability: "nonpayable", inputs: [{ name: "taskId", type: "uint256" }, { name: "proof", type: "string" }], outputs: [] },
  { name: "approveSubmission", type: "function", stateMutability: "nonpayable", inputs: [{ name: "subId", type: "uint256" }], outputs: [] },
  { name: "close", type: "function", stateMutability: "nonpayable", inputs: [{ name: "taskId", type: "uint256" }], outputs: [] },
  { name: "getTask", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "requester", type: "address" }, { name: "title", type: "string" }, { name: "instructions", type: "string" }, { name: "rewardEach", type: "uint256" }, { name: "slots", type: "uint256" }, { name: "filled", type: "uint256" }, { name: "approved", type: "uint256" }, { name: "escrow", type: "uint256" }, { name: "active", type: "bool" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "getSubmission", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "taskId", type: "uint256" }, { name: "worker", type: "address" }, { name: "proof", type: "string" }, { name: "approved", type: "bool" }, { name: "paid", type: "bool" }, { name: "at", type: "uint256" }] }] },
  { name: "getTaskSubs", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "uint256[]" }] },
  { name: "totalTasks", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;
const fmt = (a: string) => `${a.slice(0,6)}...${a.slice(-4)}`;

function SubRow({ id, busy, w, isRequester }: any) {
  const { data: s } = useReadContract({ address: ADDR, abi: ABI, functionName: "getSubmission", args: [id] });
  if (!s) return null;
  return (
    <div className="flex items-center gap-2 bg-gray-800 rounded-lg px-3 py-2 text-sm">
      <div className="flex-1 min-w-0"><span className="text-gray-300 truncate">{s.proof}</span><span className="text-xs text-gray-600 ml-1">{fmt(s.worker)}</span></div>
      {s.paid ? <span className="text-xs text-green-400">Paid ✅</span> : isRequester && <button onClick={()=>w(id)} disabled={busy} className="px-2 py-1 bg-green-500 text-black text-xs font-bold rounded hover:bg-green-400 disabled:opacity-40">Approve</button>}
    </div>
  );
}

export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<"view"|"create">("view");
  const [viewId, setViewId] = useState("0");
  const [proof, setProof] = useState("");
  const [form, setForm] = useState({ title: "", instructions: "", reward: "1", slots: "10" });
  const { data: total, refetch: rTotal } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalTasks" });
  const { data: t, refetch: rT } = useReadContract({ address: ADDR, abi: ABI, functionName: "getTask", args: [BigInt(viewId||"0")] });
  const { data: subs, refetch: rS } = useReadContract({ address: ADDR, abi: ABI, functionName: "getTaskSubs", args: [BigInt(viewId||"0")] });
  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });
  useEffect(() => { if(!isSuccess) return; rTotal(); rT(); rS(); reset(); setProof(""); setForm({title:"",instructions:"",reward:"1",slots:"10"}); setTab("view"); }, [isSuccess]); // eslint-disable-line
  const busy = isPending || isConfirming;
  const isRequester = address?.toLowerCase() === t?.requester.toLowerCase();
  const fund = Number(form.reward||"0") * Number(form.slots||"0");

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3"><span className="text-2xl">⚙️</span><span className="font-bold text-lg">Arc Microtask</span><span className="text-xs bg-violet-500/20 text-violet-400 border border-violet-500/30 px-2 py-0.5 rounded-full">{total?.toString() ?? "0"} tasks</span></div>
        <ConnectButton />
      </header>
      <main className="flex-1 max-w-xl mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center"><h1 className="text-4xl font-extrabold bg-gradient-to-br from-violet-400 to-purple-500 bg-clip-text text-transparent">Microtasks ⚙️</h1><p className="text-gray-400 text-sm mt-1">Crowd-work for micro USDC rewards</p></div>
        {busy && <div className="text-center text-sm text-violet-400 bg-violet-500/10 border border-violet-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet..." : "Processing..."}</div>}
        <div className="flex gap-2">{(["view","create"] as const).map(t => <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 rounded-xl text-sm font-semibold capitalize transition-all ${tab===t?"bg-violet-500 text-white":"bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>{t==="create"?"Post Task":"Work / Review"}</button>)}</div>
        {tab === "create" && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Title</label><input value={form.title} onChange={e=>setForm(f=>({...f,title:e.target.value}))} placeholder="Label 10 images" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-violet-500" /></div>
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Instructions</label><textarea value={form.instructions} onChange={e=>setForm(f=>({...f,instructions:e.target.value}))} rows={2} className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-violet-500 resize-none" /></div>
          <div className="grid grid-cols-2 gap-3"><div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Reward each</label><input value={form.reward} onChange={e=>setForm(f=>({...f,reward:e.target.value}))} type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none" /></div><div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Slots</label><input value={form.slots} onChange={e=>setForm(f=>({...f,slots:e.target.value}))} type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none" /></div></div>
          <div className="text-xs text-gray-500 text-center">Fund: {fund.toFixed(2)} USDC</div>
          <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"create",args:[form.title,form.instructions,parseEther(form.reward||"0"),BigInt(form.slots||"1")],value:parseEther(String(fund))})} disabled={!isConnected||busy||!form.title} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-violet-500 to-purple-500 text-white hover:opacity-90 disabled:opacity-40">{busy?"...":"Post Task ⚙️"}</button>
        </div>}
        {tab === "view" && <div className="space-y-4">
          <input value={viewId} onChange={e=>setViewId(e.target.value)} placeholder="Task ID" type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-violet-500" />
          {t && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
            <div className="flex justify-between items-start"><div><h3 className="font-bold text-lg">{t.title}</h3><p className="text-xs text-gray-500">by {fmt(t.requester)} · {t.rewardEach && formatEther(t.rewardEach)} USDC each</p></div><span className="text-xs bg-violet-500/20 text-violet-400 px-2 py-1 rounded-full">{t.filled.toString()}/{t.slots.toString()}</span></div>
            <p className="text-sm text-gray-400">{t.instructions}</p>
            {t.active && t.filled < t.slots && !isRequester && <div className="space-y-2"><input value={proof} onChange={e=>setProof(e.target.value)} placeholder="Proof of work (link, text)" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-sm focus:outline-none" /><button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"submit",args:[BigInt(viewId),proof]})} disabled={busy||!proof} className="w-full py-2.5 bg-violet-500 text-white font-bold rounded-xl hover:bg-violet-400 disabled:opacity-40">{busy?"...":"Submit Work"}</button></div>}
            {subs && subs.length > 0 && <div className="space-y-1"><p className="text-xs text-gray-500 uppercase tracking-wider">Submissions</p>{subs.map(sid => <SubRow key={sid.toString()} id={sid} busy={busy} isRequester={isRequester} w={(id:bigint)=>writeContract({address:ADDR,abi:ABI,functionName:"approveSubmission",args:[id]})} />)}</div>}
            {t.active && isRequester && <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"close",args:[BigInt(viewId)]})} disabled={busy} className="w-full py-2 bg-gray-700 text-gray-300 font-semibold rounded-xl hover:bg-gray-600 disabled:opacity-40 text-sm">{busy?"...":"Close & refund unspent"}</button>}
          </div>}
        </div>}
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-xs">Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-violet-400 hover:underline">Arc Network</a></footer>
    </div>
  );
}
