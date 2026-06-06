const express = require('express');
const multer = require('multer');
const sharp = require('sharp');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 5000;

// 中间件
app.use(cors());
app.use(express.json());

// 确保临时上传目录存在
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// 配置 multer：内存存储（不写磁盘，直接处理）
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB 限制
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('只支持 JPG、PNG、WebP 格式'));
    }
  },
});

// === API 路由（必须在静态文件之前） ===

// 健康检查
app.get('/api', (req, res) => {
  res.json({ status: 'ok', service: '图片压缩 API' });
});

// 压缩接口
app.post('/api/compress', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: '请上传一张图片' });
    }

    const quality = parseInt(req.body.quality) || 80;
    const originalSize = req.file.size;

    // 根据原图格式和用户意图决定输出格式
    let outputFormat = req.file.mimetype.split('/')[1];
    // WebP 压缩率更好，PNG 默认转 WebP
    if (outputFormat === 'png' && quality < 90) {
      outputFormat = 'webp';
    }

    let compressedBuffer;
    const sharpInstance = sharp(req.file.buffer);

    // 获取原图尺寸
    const metadata = await sharpInstance.metadata();

    switch (outputFormat) {
      case 'jpeg':
      case 'jpg':
        compressedBuffer = await sharpInstance.jpeg({ quality }).toBuffer();
        break;
      case 'png':
        compressedBuffer = await sharpInstance.png({ quality }).toBuffer();
        break;
      case 'webp':
        compressedBuffer = await sharpInstance.webp({ quality }).toBuffer();
        break;
      default:
        compressedBuffer = await sharpInstance.jpeg({ quality }).toBuffer();
        outputFormat = 'jpeg';
    }

    const compressedSize = compressedBuffer.length;
    const savedPercent = Math.round((1 - compressedSize / originalSize) * 100);

    // 如果压缩后反而更大（已经高度压缩过的图），返回原图
    if (compressedSize >= originalSize) {
      return res.json({
        success: true,
        alreadyOptimized: true,
        originalSize,
        compressedSize: originalSize,
        savedPercent: 0,
        format: outputFormat,
        width: metadata.width,
        height: metadata.height,
      });
    }

    // 返回压缩后的图片
    const base64 = compressedBuffer.toString('base64');

    res.json({
      success: true,
      alreadyOptimized: false,
      originalSize,
      compressedSize,
      savedPercent,
      format: outputFormat,
      width: metadata.width,
      height: metadata.height,
      image: `data:image/${outputFormat};base64,${base64}`,
    });
  } catch (error) {
    console.error('压缩失败:', error.message);
    res.status(500).json({ error: `压缩失败: ${error.message}` });
  }
});

// 错误处理
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: '文件大小不能超过 20MB' });
    }
    return res.status(400).json({ error: err.message });
  }
  if (err.message) {
    return res.status(400).json({ error: err.message });
  }
  res.status(500).json({ error: '服务器内部错误' });
});

// === 生产环境：前端静态文件（API 路由之后） ===
const clientDistPath = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  // SPA 回退：所有非 API 路由返回 index.html
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
  console.log('📦 前端服务: ' + clientDistPath);
}

app.listen(PORT, () => {
  console.log(`🖼️  服务已启动: http://localhost:${PORT}`);
  console.log(`📌 压缩接口: POST http://localhost:${PORT}/api/compress`);
});
