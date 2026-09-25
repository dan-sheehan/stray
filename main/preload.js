'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('stray', {
  load: () => ipcRenderer.invoke('feedback:load'),
  save: (item) => ipcRenderer.invoke('capture:save', item),
  openFile: () => ipcRenderer.invoke('feedback:open'),
  hideCapture: () => ipcRenderer.send('capture:hide'),
  onChanged: (fn) => ipcRenderer.on('feedback:changed', () => fn()),
  onCaptureShown: (fn) => ipcRenderer.on('capture:shown', () => fn()),
});
