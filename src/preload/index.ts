import { contextBridge } from 'electron'

// API esposta al renderer; verrà estesa nel Task 3.
const api = {}

contextBridge.exposeInMainWorld('api', api)

export type Api = typeof api
