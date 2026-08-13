import { Interface } from "../template";

type Subs = { scalar: number };
type Locals = { "digit-count": number };

// as in artiq/applets/big_number.py
let fallbacks: Locals = { "digit-count": 10 };

let style = document.createElement("style");
style.innerHTML = `
    .big_number {
        font-family: monospace;
        font-size: 72px;
    }
`;
document.head.appendChild(style);

export let argsShape = {
    positionals: [ "scalar" ],
    localnames: [ "digit-count" ],
};

export let from: Interface["from"] = ([ subs, locals ]) => {
    let parent: HTMLElement;

    let digits = { ...fallbacks, ...locals as Partial<Locals> }["digit-count"];

    // TODO: Add unit symbol
    let fmt = (f: number, n: number) => new Intl.NumberFormat("en-EN", { useGrouping: false, maximumSignificantDigits: n }).format(f);

    let setup = (el: HTMLElement, subs: Record<string, any>) => {
        parent = el;
        parent.classList.add("big_number");
        parent.innerText = fmt((subs as Subs).scalar, digits);
    };

    let update = (subs: Record<string, any>) =>
        parent.innerText = fmt((subs as Subs).scalar, digits);

    return [
        { subs, setup, update },
        { w: 5, h: 2 },
    ];
};