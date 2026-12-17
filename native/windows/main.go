package main

import (
	_ "embed"
	"net/url"
	"os"
	"path/filepath"
	"runtime"

	webview "github.com/jchv/go-webview2"
	"golang.org/x/sys/windows"
)

//go:embed index.html
var game []byte

func fail(message string) {
	title, _ := windows.UTF16PtrFromString("Touchline")
	text, _ := windows.UTF16PtrFromString(message)
	windows.MessageBox(0, text, title, 0x10)
	os.Exit(1)
}

func main() {
	runtime.LockOSThread()
	root, err := os.UserCacheDir()
	if err != nil {
		fail(err.Error())
	}
	dir := filepath.Join(root, "Touchline")
	if err = os.MkdirAll(dir, 0700); err != nil {
		fail(err.Error())
	}
	page := filepath.Join(dir, "index.html")
	if err = os.WriteFile(page, game, 0600); err != nil {
		fail(err.Error())
	}
	w := webview.NewWithOptions(webview.WebViewOptions{
		DataPath: filepath.Join(dir, "Profile"), AutoFocus: true, Debug: true,
		WindowOptions: webview.WindowOptions{Title: "Touchline", Width: 1100, Height: 720, Center: true, IconId: 1},
	})
	if w == nil {
		fail("Touchline kunne ikke starte. Kontrollér, at Microsoft Edge WebView2 Runtime er installeret.")
	}
	defer w.Destroy()
	// start in borderless full screen; F11 switches between that and the normal window
	fs := &fullscreen{}
	hwnd := uintptr(w.Window())
	fs.set(hwnd, true)
	w.Bind("touchlineWriteSave", writeSave)
	w.Bind("touchlineQuit", func() { w.Dispatch(func() { w.Terminate() }) })
	w.Bind("touchlineFullscreen", func() { w.Dispatch(func() { fs.set(hwnd, !fs.on) }) })
	w.Init(`addEventListener('keydown', e => { if (e.key === 'F11') { e.preventDefault(); window.touchlineFullscreen && window.touchlineFullscreen(); } }, true);`)
	u := url.URL{Scheme: "file", Path: "/" + filepath.ToSlash(page)}
	w.Navigate(u.String())
	w.Run()
}
