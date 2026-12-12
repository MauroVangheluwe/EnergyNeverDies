// Verbinding telefoon ↔ installatie via een openbare MQTT-berichtendienst (WebSocket, geen account nodig).
// Telefoons op 4G kunnen de Mac niet rechtstreeks bereiken; beide verbinden met dezelfde dienst.
// Er gaat nooit iets persoonlijks over deze lijn: alleen tekenpunten, een kleur en anonieme antwoorden.
import mqtt from './vendor/mqtt.esm.js';

// Meerdere gratis diensten. Telefoon én Mac verbinden met alle diensten tegelijk en sturen over elke werkende
// verbinding: zo vinden ze elkaar altijd, ook als een netwerk sommige diensten blokkeert. De Mac negeert dubbels.
export const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://test.mosquitto.org:8081'
];
// Onderwerp: lang en willekeurig zodat andere gebruikers van de dienst er niet toevallig op uitkomen.
export const TOPIC = 'energyneverdies/transfo-2026/k7q4x9';

/** Brokerlijst; voor tests te vervangen met ?broker=ws://127.0.0.1:8888 (of meerdere, met komma's) in het adres. */
export function brokers() {
  const b = new URLSearchParams(location.search).get('broker');
  return b ? b.split(',') : BROKERS;
}

const options = () => ({
  clientId: 'end-' + Math.random().toString(36).slice(2, 10),
  keepalive: 20, reconnectPeriod: 3000, connectTimeout: 8000, clean: true, protocolVersion: 4
});

/** Telefoon: verbindt met alle diensten; mqtt.js verbindt elke verbinding zelf opnieuw (elke 3 s). */
export class PhoneLink {
  constructor(onMessage, onState) {
    this.onMessage = onMessage; this.onState = onState; this.clients = [];
    for (const url of brokers()) {
      const c = mqtt.connect(url, options()); c.url = url;
      c.on('connect', () => { this.wasOnline = true; c.subscribe([`${TOPIC}/alive`, `${TOPIC}/ack/#`]); this.onState?.('online'); });
      c.on('close', () => this.onState?.(this.online ? 'online' : 'offline'));
      c.on('message', (topic, buf) => { try { this.onMessage?.(topic.slice(TOPIC.length + 1), JSON.parse(buf.toString())); } catch {} });
      this.clients.push(c);
    }
  }
  /** Terug in beeld na vergrendelen of wisselen van app: meteen opnieuw verbinden waar nodig. */
  wake() { this.clients.forEach(c => { if (!c.connected) c.reconnect(); }); }
  get online() { return this.clients.some(c => c.connected); }
  send(sub, data, qos = 0) {
    const msg = JSON.stringify(data); let sent = false;
    for (const c of this.clients) if (c.connected) { c.publish(`${TOPIC}/${sub}`, msg, { qos }); sent = true; }
    return sent;
  }
}

/** Installatie: luistert naar alle diensten tegelijk; antwoorden gaan terug via de dienst waarop het bericht binnenkwam. */
export class InstallationLink {
  constructor(onMessage, info = () => ({})) {
    this.onMessage = onMessage; this.info = info; this.clients = [];
    for (const url of brokers()) {
      const c = mqtt.connect(url, options()); c.url = url;
      c.on('connect', () => c.subscribe([`${TOPIC}/draw`, `${TOPIC}/answer`, `${TOPIC}/session`, `${TOPIC}/veld`]));
      c.on('message', (topic, buf) => {
        try { this.onMessage(topic.slice(TOPIC.length + 1), JSON.parse(buf.toString()), (sub, data) => c.publish(`${TOPIC}/${sub}`, JSON.stringify(data), { qos: 1 })); } catch {}
      });
      this.clients.push(c);
    }
    // Teken van leven, zodat telefoons kunnen tonen dat de installatie luistert.
    // Met de kleuren van het deel dat nu speelt: de telefoons tonen hetzelfde veld als achtergrond.
    this.alive = setInterval(() => { let msg = '{"ok":1}'; try { msg = JSON.stringify({ ok: 1, ...this.info() }); } catch {}
      this.clients.forEach(c => c.connected && c.publish(`${TOPIC}/alive`, msg)); }, 4000);
  }
  get connected() { return this.clients.filter(c => c.connected).length; }
  close() { clearInterval(this.alive); this.clients.forEach(c => c.end(true)); }
}
