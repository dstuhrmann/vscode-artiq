package main

import (
	"embed"
	"fmt"
	"html/template"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"web-artiq/proxy"
)

//go:embed static/*.html
var files embed.FS

var tmpl = template.Must(template.ParseFS(files, "static/*.html"))

func views() []string {
	var all []string
	entries, err := os.ReadDir("src")
	if err != nil {
		return all
	}

	for _, entry := range entries {
		if entry.IsDir() || filepath.Ext(entry.Name()) != ".ts" {
			continue
		}

		name := strings.TrimSuffix(entry.Name(), ".ts")
		all = append(all, name)
	}

	return all
}

func styled(view string) bool {
	_, err := os.Stat(filepath.Join("src", view+".css"))
	return err == nil
}

func viewHandler(w http.ResponseWriter, r *http.Request) {
	name := r.URL.Path[1:]

	err := tmpl.ExecuteTemplate(w, "index.html", nil)

	if err != nil {
		log.Printf("render view %v: %v", name, err)
	}
}

func fileHandler(w http.ResponseWriter, r *http.Request) {
	http.ServeFile(w, r, r.URL.Path[1:])
}

func main() {
	http.HandleFunc("/", viewHandler)
	http.HandleFunc("/static/", fileHandler)
	http.HandleFunc("/proxy/", proxy.HandlerFunc)

	if len(os.Args) < 2 {
		fmt.Println("missing URI argument")
		return
	}
	log.Printf("Listening at http://%s", os.Args[1])
	log.Fatal(http.ListenAndServe(os.Args[1], nil))
}
