import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import { testConnection } from "./config/database.js";
import { dbConfigRouter } from "./routes/dbConfig.js";
import { historyRouter } from "./routes/history.js";
import { jobRouter } from "./routes/job.js";
import { jobGroupRouter } from "./routes/jobGroup.js";
import { schemaRouter } from "./routes/schema.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// 미들웨어
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 라우터
app.use("/api/jobs", jobRouter);
app.use("/api/history", historyRouter);
app.use("/api/db-configs", dbConfigRouter);
app.use("/api/schema", schemaRouter);
app.use("/api/job-groups", jobGroupRouter);

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "ok", message: "Server is running" });
});

// 서버 시작
const startServer = async () => {
  // 메타데이터 저장용 데이터베이스 연결 테스트
  const dbConnected = await testConnection();
  if (!dbConnected) {
    console.error(
      "메타데이터 저장용 데이터베이스 연결에 실패했습니다. 서버를 종료합니다."
    );
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
    console.log("메타데이터 저장용 DB 연결 완료");
    console.log("작업별로 다른 데이터베이스에 연결할 수 있습니다.");
  });
};

startServer();
