const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const mongoose = require("mongoose");
require("dotenv").config();
const authRoutes = require("./routes/auth");

const app = express();
app.use(cors());
app.use(express.json());



mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log("✅ MongoDB connected"))
.catch((err) => console.error("MongoDB connection error:", err));

app.use("/auth", authRoutes);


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
    // send message to partner
    socket.partner.emit("message", { from: "partner", text: msg, status: "delivered" });

    // update sender side with delivered tick
    socket.emit("messageStatus", { text: msg, status: "delivered" });
  }
});

// Optional: seen indicator when partner actually reads it
socket.on("seen", (msgText) => {
  if (socket.partner) {
    socket.partner.emit("messageSeen", { text: msgText });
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
