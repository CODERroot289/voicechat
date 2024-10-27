const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const favicon = require('serve-favicon');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });
const path = require('path');

// Serve static HTML/JS/CSS files from the 'public' folder
app.use(express.static('public'));

// Track participants
const participants = new Map();
app.use(favicon(path.join(__dirname, 'public', 'favicon.ico')));
// WebSocket signaling
wss.on('connection', (ws) => {
    ws.on('message', (message) => {
        const data = JSON.parse(message);

        if (data.type === 'new-participant') {
            participants.set(ws, data.name);
            broadcastParticipants();
            // console.log(data.name)

        }

        // Broadcast message to other connected clients
        wss.clients.forEach((client) => {
            if (client !== ws && client.readyState === WebSocket.OPEN) {
                client.send(message);
            }
        });
    });

    // Handle disconnections
    ws.on('close', () => {
        participants.delete(ws);
        broadcastParticipants();
    });

    // Broadcast participant list to all clients
    function broadcastParticipants() {
        const participantList = Array.from(participants.values());
        const payload = JSON.stringify({ type: 'update-participants', participants: participantList });

        wss.clients.forEach((client) => {
            if (client.readyState === WebSocket.OPEN) {
                client.send(payload);
            }
        });
    }
});

server.listen(3000, () => {
    console.log('Server is running on http://localhost:3000');
});
