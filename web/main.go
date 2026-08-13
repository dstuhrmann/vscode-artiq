package main

import (
	"encoding/json"
	"flag"
	"log"
	"net"
	"net/http"
	"os"
	"slices"
	"strings"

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

// The whitelist gates every proxy connection, so a path that yields no list at
// all denies the whole dashboard its data. Say so instead of serving 403s only.
func whitelist(path string) []string {
	list := []string{}

	if path == "" {
		log.Print("no --whitelist given, refusing every proxy connection")
		return list
	}

	j, err := os.ReadFile(path)
	if err != nil {
		log.Fatalf("whitelist %s: %v", path, err)
	}

	if err := json.Unmarshal(j, &list); err != nil {
		log.Fatalf("whitelist %s: %v", path, err)
	}

	return list
}

func main() {
	wlPath := flag.String("whitelist", "", "path to a JSON array of proxyable ports")
	flag.Parse()

	args := flag.Args()
	if len(args) < 1 {
		log.Fatal("missing URI argument")
	}

	// flag.Parse() stops at the first non-flag argument, so anything flag
	// shaped behind the address would be dropped without a word
	for _, arg := range args[1:] {
		if strings.HasPrefix(arg, "-") {
			log.Fatalf("%s needs to precede the URI argument", arg)
		}
	}

	wl := whitelist(*wlPath)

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

	log.Printf("Listening at http://%s", advertised(args[0]))
	log.Fatal(http.ListenAndServe(args[0], nil))
}
