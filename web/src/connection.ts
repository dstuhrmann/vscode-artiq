/*
 * Every socket the dashboard holds to the master registers here.
 *
 * sipyco never reconnects on its own: a closed socket stays closed and the pane
 * behind it silently stops updating. So a connection hands in the call that
 * opens it again, the page says out loud that it lost one and opens the lost
 * ones again when the user asks for it.
 */

type Open = (onClose: () => void) => void;
type Link = { name: string, open: Open, lost: boolean };

let links: Link[] = [];
let banner: HTMLElement;
let names: HTMLElement;

let render = () => {
    let lost = links.filter(l => l.lost);
    banner.classList.toggle("lost", lost.length > 0);
    names.innerText = lost.map(l => l.name).join(", ");
};

let start = (link: Link) => {
    link.lost = false;
    render();

    // a socket that fails to open closes right away, which lands here again and
    // puts the connection back into the lost state
    link.open(() => {
        link.lost = true;
        render();
    });
};

export let keep = (name: string, open: Open) => {
    let link: Link = { name, open, lost: false };
    links.push(link);
    start(link);
};

export let setup = (el: HTMLElement) => {
    banner = el;
    banner.classList.add("connection");

    let text = document.createElement("span");
    text.classList.add("message");
    text.innerText = "Connection lost:";

    names = document.createElement("span");
    names.classList.add("names");

    let button = document.createElement("button");
    button.setAttribute("type", "button");
    button.innerText = "Connect again";
    button.addEventListener("click", () => links.filter(l => l.lost).forEach(start));

    banner.append(text, names, button);
    render();
};
