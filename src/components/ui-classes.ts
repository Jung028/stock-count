export const pressable = "transition duration-150 ease-out active:scale-[0.97] disabled:active:scale-100";

const action = `flex items-center justify-center gap-2 rounded-full font-bold disabled:cursor-not-allowed disabled:opacity-50 ${pressable}`;

export const mainAction = `${action} h-14 px-5 text-[17px] bg-ink text-white hover:bg-ink/85`;

export const mainActionSmall = `${action} h-11 px-4 text-sub bg-ink text-white hover:bg-ink/85`;

export const outlinedAction = `${action} h-11 px-4 text-sub border border-edge bg-white text-ink hover:bg-soft`;

export const card = "rounded-2xl border border-line bg-white shadow-[0_1px_2px_rgba(10,10,10,0.04)]";
export const outlinedActionLarge = `${action} h-14 px-5 text-[17px] border border-edge bg-white text-ink hover:bg-soft`;
export const outlinedActionSmall = `${action} h-11 px-3.5 text-[14px] border border-edge bg-white text-ink hover:bg-soft`;
