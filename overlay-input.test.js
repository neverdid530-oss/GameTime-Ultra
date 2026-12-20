import test from "node:test";
import assert from "node:assert/strict";
import {readInput,applyInput,inputKey} from "./overlay-input.js";

function memory(){
  const values=new Map();
  return {getItem:key=>values.get(key), setItem:(key,value)=>values.set(key,value)};
}

test("click through and lock are independent, immediate and global",async()=>{
  const store=memory();
  store.setItem("hud:",JSON.stringify({pass:true,lock:true}));
  assert.equal(readInput(store).pass,true);
  for (const [lock,pass] of [[false,false],[true,false],[true,true],[false,true],[false,false]]) {
    const invoke=async(cmd,options)=>{
      assert.equal(cmd,"overlay_input");
      assert.deepEqual(options,{lock,pass,position:null});
      return [-835,210];
    };
    await applyInput(store,invoke,{lock,pass});
    store.setItem("hud:Silver Palace",JSON.stringify({pass:!pass,lock:!lock}));
    store.setItem("hud:",JSON.stringify({pass:!pass,lock:!lock}));
    assert.deepEqual(readInput(store),{lock,pass,position:lock?[-835,210]:null});
  }
});

test("restore locked position only at startup and keep last state on native error",async()=>{
  const store=memory();
  const saved={pass:false,lock:true,position:[131,252]};
  store.setItem(inputKey,JSON.stringify(saved));
  await applyInput(store,async(_,input)=>{
    assert.deepEqual(input,saved);
    return input.position;
  },readInput(store),true);
  await assert.rejects(applyInput(store,async()=>{throw Error("Unavailable")},{lock:false,pass:true}));
  assert.deepEqual(readInput(store),saved);
});

test("storage failure leaves click through reversible",async()=>{
  const store={setItem(){throw Error("full")}};
  const actual=await applyInput(store,async()=>[0,0],{lock:false,pass:true});
  assert.equal(actual.pass,true);
  assert.equal(actual.unsaved,true);
});
