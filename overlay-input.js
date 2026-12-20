export const inputKey = "overlay.input.v1";

export function readInput(storage) {
  try {
    const raw = storage.getItem(inputKey) || storage.getItem("hud:") || "{}";
    const {lock,pass,position} = JSON.parse(raw);
    const valid = Array.isArray(position) && position.length===2 &&
      position.every(n=>Number.isInteger(n) && Math.abs(n)<100000);
    return {lock:!!lock, pass:!!pass, position:lock && valid ? position : null};
  } catch {
    return {lock:false,pass:false,position:null};
  }
}

// Only the main window writes input settings. Game profiles control appearance.
export async function applyInput(storage, invoke, input, restore=false) {
  const {lock,pass} = input;
  const position = await invoke("overlay_input", {
    lock,pass,position:restore && lock ? input.position : null
  });
  const applied={lock,pass,position:lock ? position : null};
  try { storage.setItem(inputKey,JSON.stringify(applied)); }
  catch { return {...applied, unsaved:true}; }
  return applied;
}
