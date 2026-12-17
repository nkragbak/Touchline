package main

import "golang.org/x/sys/windows"

// No file names or paths are accepted from the WebView.
func writeSave(slot int, kind, raw string) error {
	docs, err := windows.KnownFolderPath(windows.FOLDERID_Documents, 0)
	if err != nil {
		return err
	}
	return storeCareer(docs, slot, kind, raw)
}
