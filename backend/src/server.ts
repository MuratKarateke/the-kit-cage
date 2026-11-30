import dotenv from "dotenv";
import app from "./app";

dotenv.config();

const PORT = Number(process.env.PORT || 5000);

app.listen(PORT, "127.0.0.1", () => {
  console.log("The Kit Cage Backend");
  console.log(`Server running at http://localhost:${PORT}`);
});
