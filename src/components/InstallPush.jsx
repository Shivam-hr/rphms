import { useEffect, useState } from 'react'
import { Smartphone, BellRing, BellOff } from 'lucide-react'
import { pushSupported, getSubscription, enablePush, disablePush, testNotification } from '../push'

const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent)
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true

export default function InstallPush({ profile }) {
  const [installEvt, setInstallEvt] = useState(null)
  const [standalone, setStandalone] = useState(isStandalone())
  const [subscribed, setSubscribed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const isDoctor = profile.role === 'doctor'
  const supported = pushSupported()

  useEffect(() => {
    const onPrompt = (e) => { e.preventDefault(); setInstallEvt(e) }
    const onInstalled = () => { setInstallEvt(null); setStandalone(true) }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  useEffect(() => {
    if (!isDoctor || !supported) return
    getSubscription().then((s) => setSubscribed(!!s && Notification.permission === 'granted'))
  }, [isDoctor, supported])

  async function install() {
    installEvt.prompt()
    await installEvt.userChoice
    setInstallEvt(null)
  }
  async function turnOn() {
    setBusy(true); setMsg('')
    try { await enablePush(profile.id); setSubscribed(true); setMsg('Alerts are on for this device.') }
    catch (e) { setMsg(e.message) }
    setBusy(false)
  }
  async function turnOff() {
    setBusy(true); setMsg('')
    try { await disablePush(); setSubscribed(false) } catch (e) { setMsg(e.message) }
    setBusy(false)
  }

  const showInstall = !standalone && (installEvt || isIOS)
  if (!showInstall && !isDoctor) return null

  return (
    <div className="app-banner">
      {showInstall && (
        <div className="banner-item">
          <Smartphone size={18} />
          {installEvt
            ? <><span className="grow">Install this app on your phone</span><button className="btn sm" onClick={install}>Install app</button></>
            : <span className="grow">To install on iPhone: tap Share, then “Add to Home Screen”.</span>}
        </div>
      )}
      {isDoctor && (
        <div className="banner-item">
          {subscribed ? <BellRing size={18} /> : <BellOff size={18} />}
          {!supported ? (
            <span className="grow">{isIOS && !standalone
              ? 'On iPhone, add the app to the Home Screen first, then open it to turn on alerts.'
              : 'Phone alerts are not supported in this browser.'}</span>
          ) : subscribed ? (
            <>
              <span className="grow">Phone alerts are on for this device.</span>
              <button className="btn sm ghost" disabled={busy} onClick={() => testNotification().catch((e) => setMsg(e.message))}>Send test</button>
              <button className="btn sm ghost" disabled={busy} onClick={turnOff}>Turn off</button>
            </>
          ) : (
            <>
              <span className="grow">Get an alert on this device when a patient has an abnormal reading.</span>
              <button className="btn sm" disabled={busy} onClick={turnOn}>{busy ? 'Please wait…' : 'Turn on alerts'}</button>
            </>
          )}
        </div>
      )}
      {msg && <div className="banner-msg">{msg}</div>}
    </div>
  )
}
