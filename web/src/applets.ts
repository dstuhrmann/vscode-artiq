import * as schedule from "./applets/schedule";
import * as ccb from "./applets/ccb";
import * as layout from "./applets/layout";
import * as manager from "./applets/manager";
import * as template from "./applets/template";
import * as plotlyutils from "./applets/plotlyutils";
import * as connection from "./connection";

let pane: HTMLElement;

export let setup = (el: HTMLElement) => {
    pane = el;

    let grid = document.createElement("div");
    grid.classList.add("grid-stack");
    pane.append(grid);

    layout.init(grid);

    manager.handleFuncs({

        updateVisibility: layout.updateVisibility,

        remove: leafs => leafs.forEach(l => {
            layout.remove(l.group, l.name);
            schedule.remove(l.group, l.name);
        }),
    });

    manager.setup(layout.newManagerItem());

    ccb.handleFuncs({

        create_applet: async args => {
            let leaf = manager.create(args.group, args.name);
            if (!leaf) return;

            let fetched = await template.fetch(args.command);
            if (!fetched) return;

            let [ applet, gridDefaults ] = fetched;
            let host = await layout.newTemplateItem(leaf, gridDefaults);
            if (!host) return;

            schedule.setup(args.group, args.name, applet, host);
        },

        restart_applet: args => {
            // TODO
        },

        disable_applet: args => {
            // TODO
        },

        disable_applet_group: args => {
            // legacy alias for calling disable_applet with "name" neglected
            // TODO
        },
    });

    connection.keep("applets", onClose => ccb.listen(onClose));
};

// both the grid and the plots draw for the size of their container, which is
// none at all while the pane is hidden, so they measure again once it is shown
export let show = () => {
    layout.relayout();
    plotlyutils.resizeAll(pane);
};
