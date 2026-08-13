type Config = {
    // the master broadcasts log records without end, so the log pane drops the
    // oldest ones rather than growing until the browser gives up
    logLimit: number,
};

let defaults: Config = { logLimit: 1000 };

// the file is copied next to the bundle, so an operator retunes the dashboard by
// editing what the server hands out instead of building it again
let path = "/static/dashboard.json";

let load = async (): Promise<Config> => {
    try {
        let response = await window.fetch(path);
        if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);

        return { ...defaults, ...await response.json() };
    } catch (err) {
        console.error(`dashboard: ${path} is unusable, falling back to the built in configuration`, err);
        return defaults;
    }
};

export let config: Config = await load();
