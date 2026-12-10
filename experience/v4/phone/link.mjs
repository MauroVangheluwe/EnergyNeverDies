// Verbinding telefoon ↔ installatie via een openbare MQTT-berichtendienst (WebSocket, geen account nodig).
// Telefoons op 4G kunnen de Mac niet rechtstreeks bereiken; beide verbinden met dezelfde dienst.
// Er gaat nooit iets persoonlijks over deze lijn: alleen tekenpunten, een kleur en anonieme antwoorden.
import mqtt from './vendor/mqtt.esm.js';

// Meerdere gratis diensten: de telefoon gebruikt de eerste die werkt, de Mac luistert naar allemaal.
export const BROKERS = [
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://broker.emqx.io:8084/mqtt',
  'wss://test.mosquitto.org:8081'
];
// Onderwerp: lang en willekeurig zodat andere gebruikers van de dienst er niet toevallig op uitkomen.
export const TOPIC = 'energyneverdies/transfo-2026/k7q4x9';

/** Brokerlijst; voor tests te vervangen met ?broker=ws://127.0.0.1:8888 in het adres. */
export function brokers() {
  const b = new URLSearchParams(location.search).get('broker');
  return b ? [b] : BROKERS;
}

const options = () => ({
  clientId: 'end-' + Math.random().toString(36).slice(2, 10),
  keepalive: 20, reconnectPeriod: 3000, connectTimeout: 8000, clean: true, protocolVersion: 4
});

/** Telefoon: één verbinding, met de volgende dienst als de huidige niet lukt. */
export class PhoneLink {
  constructor(onMessage, onState) {
    this.onMessage = onMessage; this.onState = onState; this.list = brokers(); this.i = 0; this.client = null;
    this.connect();
  }
  connect() {
    const url = this.list[this.i % this.list.length];
    const c = this.client = mqtt.connect(url, options());
    let ok = false;
    const giveUp = setTimeout(() => { if (!ok) { c.end(true); this.i++; this.connect(); } }, 9000);
    c.on('connect', () => { ok = true; clearTimeout(giveUp); c.subscribe([`${TOPIC}/alive`, `${TOPIC}/ack/#`]); this.onState?.('online'); });
    c.on('close', () => this.onState?.('offline'));
    c.on('message', (topic, buf) => { try { this.onMessage?.(topic.slice(TOPIC.length + 1), JSON.parse(buf.toString())); } catch {} });
  }
  get online() { return !!this.client?.connected; }
  send(sub, data, qos = 0) { if (this.online) this.client.publish(`${TOPIC}/${sub}`, JSON.stringify(data), { qos }); return this.online; }
}

/** Installatie: luistert naar alle diensten tegelijk; antwoorden gaan terug via de dienst waarop het bericht binnenkwam. */
export class InstallationLink {
  constructor(onMessage) {
    this.onMessage = onMessage; this.clients = [];
    for (const url of brokers()) {
      const c = mqtt.connect(url, options()); c.url = url;
      c.on('connect', () => c.subscribe([`${TOPIC}/draw`, `${TOPIC}/answer`]));
      c.on('message', (topic, buf) => {
        try { this.onMessage(topic.slice(TOPIC.length + 1), JSON.parse(buf.toString()), (sub, data) => c.publish(`${TOPIC}/${sub}`, JSON.stringify(data), { qos: 1 })); } catch {}
      });
      this.clients.push(c);
    }
    // Teken van leven, zodat telefoons kunnen tonen dat de installatie luistert.
    this.alive = setInterval(() => this.clients.forEach(c => c.connected && c.publish(`${TOPIC}/alive`, '{"ok":1}')), 4000);
  }
  get connected() { return this.clients.filter(c => c.connected).length; }
  close() { clearInterval(this.alive); this.clients.forEach(c => c.end(true)); }
}
