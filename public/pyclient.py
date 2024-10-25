import asyncio
import websockets
import pyaudio
import json

# WebSocket server address
SERVER_ADDRESS = "ws://localhost:3000"

# Audio configuration
CHUNK = 1024
FORMAT = pyaudio.paInt16
CHANNELS = 1
RATE = 44100

# Initialize PyAudio
audio = pyaudio.PyAudio()

# Create a stream for audio input
stream_input = audio.open(format=FORMAT,
                           channels=CHANNELS,
                           rate=RATE,
                           input=True,
                           frames_per_buffer=CHUNK)

# Create a stream for audio output
stream_output = audio.open(format=FORMAT,
                            channels=CHANNELS,
                            rate=RATE,
                            output=True,
                            frames_per_buffer=CHUNK)

async def send_audio(websocket):
    while True:
        data = stream_input.read(CHUNK)
        await websocket.send(data)

async def receive_audio(websocket):
    while True:
        data = await websocket.recv()
        # If the received data is binary audio data, write to output stream
        if isinstance(data, bytes):
            stream_output.write(data)
        else:
            # Assuming it's JSON if not binary
            message = json.loads(data)
            # Handle signaling messages (if needed)
            # For example, you can print or process the message
            print("Received signaling message:", message)

async def main():
    async with websockets.connect(SERVER_ADDRESS) as websocket:
        # Notify the server of a new participant (you might need to send a username)
        username = input("Enter your username: ")
        await websocket.send(json.dumps({"type": "new-participant", "name": username}))

        # Start sending and receiving audio
        send_task = asyncio.create_task(send_audio(websocket))
        receive_task = asyncio.create_task(receive_audio(websocket))

        # Wait for both tasks to complete
        await asyncio.gather(send_task, receive_task)

if __name__ == "__main__":
    asyncio.run(main())

# Cleanup
stream_input.stop_stream()
stream_input.close()
stream_output.stop_stream()
stream_output.close()
audio.terminate()
