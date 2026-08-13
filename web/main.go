package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"slices"

	"web-artiq/proxy"
)

// The dashboard shows every view as a pane of one page, so this is the only page
// there is. It names the assets esbuild emits itself, nothing is generated here.
func indexHandler(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path != "/" {
		http.NotFound(w, r)
		return
	}

	http.ServeFile(w, r, "static/index.html")
}

func fileHandler(w http.ResponseWriter, r *http.Request) {
	http.ServeFile(w, r, r.URL.Path[1:])
}

// An address without a host listens on every interface, which is what serves
// the dashboard to the network. Name the machine in the log line then, so the
// URL can be handed to someone else as printed.
func advertised(addr string) string {
	host, port, err := net.SplitHostPort(addr)
	if err != nil || host != "" {
		return addr
	}

	name, err := os.Hostname()
	if err != nil {
		return addr
	}

	return net.JoinHostPort(name, port)
}

func whitelist() []string {
	wlPath := flag.String("whitelist", "", "")
	flag.Parse()

	list := []string{}

	if *wlPath == "" {
		return list
	}

	j, err := os.ReadFile(*wlPath)
	if err != nil {
		return list
	}

	json.Unmarshal([]byte(j), &list)
	return list
}

func main() {
	wl := whitelist()
	args := flag.Args()

	http.HandleFunc("/", indexHandler)
	http.HandleFunc("/static/", fileHandler)
	http.HandleFunc("/proxy/", func(w http.ResponseWriter, r *http.Request) {
		if !slices.Contains(wl, proxy.Port(r)) {
			w.WriteHeader(403)
			w.Write([]byte("403 - Forbidden\n"))
			return
		}

		proxy.HandlerFunc(w, r)
	})

	if len(args) < 1 {
		fmt.Println("missing URI argument")
		return
	}

	log.Printf("Listening at http://%s", advertised(args[0]))
	log.Fatal(http.ListenAndServe(args[0], nil))
}
