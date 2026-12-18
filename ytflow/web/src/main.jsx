import React from 'react'
import { createRoot } from 'react-dom/client'
import { Amplify } from 'aws-amplify'
import '@aws-amplify/ui-react/styles.css'
import '@xyflow/react/dist/style.css'
import './style.css'
import App from './App.jsx'
import { setConfig } from './api.js'

fetch('./config.json').then(r => r.json()).then(cfg => {
  setConfig(cfg)
  Amplify.configure({ Auth: { Cognito: { userPoolId: cfg.userPoolId, userPoolClientId: cfg.clientId, loginWith: { email: true } } } })
  createRoot(document.getElementById('root')).render(<App />)
})
