package main

import (
	"unsafe"

	"golang.org/x/sys/windows"
)

/* Borderless full screen: the window loses its frame and covers the whole monitor it is on, taskbar included.
   F11 in the page toggles back to the framed window it came from (see main.go). */

var (
	user32            = windows.NewLazySystemDLL("user32.dll")
	pGetWindowLongPtr = user32.NewProc("GetWindowLongPtrW")
	pSetWindowLongPtr = user32.NewProc("SetWindowLongPtrW")
	pGetWindowRect    = user32.NewProc("GetWindowRect")
	pMonitorFromWin   = user32.NewProc("MonitorFromWindow")
	pGetMonitorInfo   = user32.NewProc("GetMonitorInfoW")
	pSetWindowPos     = user32.NewProc("SetWindowPos")
)

const (
	gwlStyle           = ^uintptr(15) // GWL_STYLE = -16
	wsOverlappedWindow = 0x00CF0000
	monitorDefaultNear = 2
	swpNoZOrder        = 0x0004
	swpNoOwnerZOrder   = 0x0200
	swpFrameChanged    = 0x0020
	swpNoActivate      = 0x0010
)

type rect struct{ Left, Top, Right, Bottom int32 }
type monitorInfo struct {
	Size    uint32
	Monitor rect
	Work    rect
	Flags   uint32
}

type fullscreen struct {
	on    bool
	style uintptr
	prev  rect
}

func (f *fullscreen) set(hwnd uintptr, on bool) {
	if hwnd == 0 || on == f.on {
		return
	}
	if on {
		f.style, _, _ = pGetWindowLongPtr.Call(hwnd, gwlStyle)
		pGetWindowRect.Call(hwnd, uintptr(unsafe.Pointer(&f.prev)))
		mon, _, _ := pMonitorFromWin.Call(hwnd, monitorDefaultNear)
		mi := monitorInfo{Size: uint32(unsafe.Sizeof(monitorInfo{}))}
		if r, _, _ := pGetMonitorInfo.Call(mon, uintptr(unsafe.Pointer(&mi))); r == 0 {
			return
		}
		pSetWindowLongPtr.Call(hwnd, gwlStyle, f.style&^wsOverlappedWindow)
		m := mi.Monitor
		pSetWindowPos.Call(hwnd, 0, uintptr(m.Left), uintptr(m.Top), uintptr(m.Right-m.Left), uintptr(m.Bottom-m.Top),
			swpNoZOrder|swpNoOwnerZOrder|swpFrameChanged)
	} else {
		pSetWindowLongPtr.Call(hwnd, gwlStyle, f.style)
		p := f.prev
		pSetWindowPos.Call(hwnd, 0, uintptr(p.Left), uintptr(p.Top), uintptr(p.Right-p.Left), uintptr(p.Bottom-p.Top),
			swpNoZOrder|swpNoOwnerZOrder|swpFrameChanged|swpNoActivate)
	}
	f.on = on
}
