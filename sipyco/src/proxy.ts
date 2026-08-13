let proxyPort = 1071; // FIXME: standardize this port via ARTIQ repo

// The proxy dials the master itself, so it is only reachable under the master's
// hostname where both run on the same machine, as they do for the extension. A
// page however is served by the proxy, so its origin points back at it from
// anywhere in the network, where the client's own host holds nothing.
let endpoint = (host: string): string => {
    if (typeof location === "undefined" || !location.protocol.startsWith("http"))
        return `ws://${host}:${proxyPort}`;

    return `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`;
};

export let chan = (host: string, port: number, banner: string, target: string) => {
    let ws = new WebSocket(`${endpoint(host)}/proxy/${host}:${port}`);

    ws.addEventListener("open", () => {
        // see: https://git.m-labs.hk/M-Labs/sipyco/src/branch/master/sipyco/sync_struct.py
        // and: https://git.m-labs.hk/M-Labs/sipyco/src/branch/master/sipyco/pc_rpc.py
        ws.send(`ARTIQ ${banner}\n`);
        ws.send(`${target}\n`);
    });

    return ws;
};