const socket = new WebSocket(`wss://${window.location.host}`);
let localStream;
let peerConnection;
let isMuted = false;
const configuration = {
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
};

// Handle incoming WebSocket messages
socket.onmessage = async (message) => {
    let data;
    if (message.data instanceof Blob) {
        const text = await message.data.text();
        data = JSON.parse(text);
    } else {
        data = JSON.parse(message.data);
    }

    if (data.type === 'offer') {
        await peerConnection.setRemoteDescription(new RTCSessionDescription(data.offer));
        const answer = await peerConnection.createAnswer();
        await peerConnection.setLocalDescription(answer);
        socket.send(JSON.stringify({ type: 'answer', answer }));
    } else if (data.type === 'answer') {
        await peerConnection.setRemoteDescription(new RTCSessionDescription(data.answer));
    } else if (data.type === 'ice-candidate') {
        const candidate = new RTCIceCandidate(data.candidate);
        peerConnection.addIceCandidate(candidate);
    } else if (data.type === 'update-participants') {
        updateParticipantList(data.participants);
    }
};

// Update participant list
function updateParticipantList(participants) {
    const participantsList = document.getElementById('participants');
    participantsList.innerHTML = ''; // Clear current list

    participants.forEach((name) => {
        const listItem = document.createElement('li');
        listItem.textContent = name;
        participantsList.appendChild(listItem);
    });
}

// Get audio stream and populate device options
async function getLocalStream() {
    try {
        localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        populateDeviceOptions();
    } catch (err) {
        console.error('Error accessing microphone:', err);
    }
}

// Populate microphone and speaker options
async function populateDeviceOptions() {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const microphoneSelect = document.getElementById('microphoneSelect');
    const speakerSelect = document.getElementById('speakerSelect');
    microphoneSelect.innerHTML = '';
    speakerSelect.innerHTML = '';

    devices.forEach((device) => {
        const option = document.createElement('option');
        option.value = device.deviceId;
        option.text = device.label || `${device.kind} ${microphoneSelect.options.length + 1}`;

        if (device.kind === 'audioinput') {
            microphoneSelect.appendChild(option);
        } else if (device.kind === 'audiooutput') {
            speakerSelect.appendChild(option);
        }
    });
}

// Initialize WebRTC connection
function createPeerConnection() {
    peerConnection = new RTCPeerConnection(configuration);
    localStream.getTracks().forEach(track => peerConnection.addTrack(track, localStream));

    peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
            socket.send(JSON.stringify({ type: 'ice-candidate', candidate: event.candidate }));
        }
    };

    peerConnection.ontrack = (event) => {
        const remoteAudio = document.getElementById('remoteAudio');
        remoteAudio.srcObject = event.streams[0];
    };
}

// Start the call
async function startCall() {
    const username = document.getElementById('username').value;
    if (!username) {
        alert("Please enter your name before starting the call.");
        return;
    }

    socket.send(JSON.stringify({ type: 'new-participant', name: username }));
    createPeerConnection();
    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);
    socket.send(JSON.stringify({ type: 'offer', offer }));
}

// Mute/Unmute
function toggleMute() {
    isMuted = !isMuted;
    localStream.getAudioTracks()[0].enabled = !isMuted;
    document.getElementById('muteButton').textContent = isMuted ? 'Unmute' : 'Mute';
}

// Event listeners
document.getElementById('startCall').addEventListener('click', async () => {
    await getLocalStream();
    startCall();
});

document.getElementById('muteButton').addEventListener('click', toggleMute);
document.getElementById('microphoneSelect').addEventListener('change', getLocalStream);
