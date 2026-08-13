type Config = {
    // the master broadcasts log records without end, so the log pane drops the
    // oldest ones rather than growing until the browser gives up
    logLimit: number,
};

// the file is copied next to the bundle, so an operator retunes the dashboard by
// editing what the server hands out instead of building it again
let path = "/static/dashboard.json";

// what is read replaces this in place: waiting for a file of a few bytes would
// hold up the whole page, while the first setting to be read is a log record
// away and every one after that is later still
export let config: Config = { logLimit: 1000 };

let load = async () => {
    try {
        let response = await window.fetch(path);
        if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);

        Object.assign(config, await response.json());
    } catch (err) {
        console.error(`dashboard: ${path} is unusable, falling back to the built in configuration`, err);
    }
};

load();
