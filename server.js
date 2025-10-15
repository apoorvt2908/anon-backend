const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
  },
});

let waitingUser = null;

io.on("connection", (socket) => {
  console.log("A user connected:", socket.id);

  if (waitingUser) {
    // Pair users
    socket.partner = waitingUser;
    waitingUser.partner = socket;

    socket.emit("partner-connected", { partnerId: waitingUser.id });
    waitingUser.emit("partner-connected", { partnerId: socket.id });

    waitingUser = null;
  } else {
    // Wait for partner
    waitingUser = socket;
    socket.emit("waiting", "Looking for a partner...");
  }

  // Handle messages
  socket.on("message", (msg) => {
    if (socket.partner) {
      socket.partner.emit("message", msg);
    }
  });

  // Handle disconnect
  socket.on("disconnect", () => {
    if (socket.partner) {
      socket.partner.emit("partner-disconnected");
      socket.partner.partner = null;
    } else if (waitingUser === socket) {
      waitingUser = null;
    }
    console.log("User disconnected:", socket.id);
  });
});

server.listen(5000, () => {
  console.log("Server running on http://localhost:5000");
});
