import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import axios from 'axios';

// 格式化文件大小
function formatSize(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

export default function App() {
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [quality, setQuality] = useState(80);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // 拖拽上传
  const onDrop = useCallback((acceptedFiles) => {
    const file = acceptedFiles[0];
    if (!file) return;
    setError(null);
    setResult(null);
    setImage(file);
    setPreview(URL.createObjectURL(file));
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': ['.jpg', '.jpeg', '.png', '.webp'] },
    maxSize: 20 * 1024 * 1024,
    multiple: false,
    onDropRejected: (rejections) => {
      const err = rejections[0]?.errors[0];
      if (err?.code === 'file-too-large') setError('文件不能超过 20MB');
      else if (err?.code === 'file-invalid-type') setError('只支持 JPG、PNG、WebP 格式');
    },
  });

  // 压缩
  const handleCompress = async () => {
    if (!image) return;
    setLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append('image', image);
    formData.append('quality', quality);

    try {
      const res = await axios.post('/api/compress', formData);
      setResult(res.data);
    } catch (err) {
      setError(err.response?.data?.error || '压缩失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  // 下载压缩后的图片
  const handleDownload = () => {
    if (!result?.image) return;
    const link = document.createElement('a');
    link.href = result.image;
    link.download = `compressed.${result.format}`;
    link.click();
  };

  // 重置
  const handleReset = () => {
    if (preview) URL.revokeObjectURL(preview);
    setImage(null);
    setPreview(null);
    setResult(null);
    setError(null);
    setQuality(80);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50">
      {/* 顶部 */}
      <header className="py-8 text-center">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">
          🖼️ 图片压缩工具
        </h1>
        <p className="text-gray-500">
          免费 · 本地处理 · 支持 JPG / PNG / WebP · 最大 20MB
        </p>
      </header>

      <main className="max-w-2xl mx-auto px-4 pb-20">
        {/* 上传区 */}
        <div
          {...getRootProps()}
          className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all duration-200 ${
            isDragActive
              ? 'border-blue-400 bg-blue-50 scale-[1.02]'
              : 'border-gray-300 bg-white hover:border-gray-400'
          }`}
        >
          <input {...getInputProps()} />
          {preview ? (
            <div>
              <img
                src={preview}
                alt="预览"
                className="max-h-64 mx-auto rounded-lg shadow mb-4"
              />
              <p className="text-sm text-gray-500">
                原始大小: <span className="font-semibold">{formatSize(image?.size)}</span>
                {' · '}
                <button
                  onClick={(e) => { e.stopPropagation(); handleReset(); }}
                  className="text-blue-500 hover:underline"
                >
                  重新选择
                </button>
              </p>
            </div>
          ) : (
            <div>
              <div className="text-5xl mb-4">📁</div>
              <p className="text-lg text-gray-600 font-medium">
                {isDragActive ? '松开鼠标上传' : '拖拽图片到此处，或点击选择'}
              </p>
              <p className="text-sm text-gray-400 mt-2">支持 JPG · PNG · WebP</p>
            </div>
          )}
        </div>

        {/* 质量滑块 */}
        {preview && !result && (
          <div className="mt-6 bg-white rounded-2xl p-6 shadow-sm">
            <div className="flex justify-between items-center mb-3">
              <label className="text-sm font-medium text-gray-700">压缩质量</label>
              <span className="text-sm font-bold text-blue-600">{quality}%</span>
            </div>
            <input
              type="range"
              min="1"
              max="100"
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-500"
            />
            <div className="flex justify-between text-xs text-gray-400 mt-1">
              <span>高压缩 / 小文件</span>
              <span>高质量 / 大文件</span>
            </div>

            <button
              onClick={handleCompress}
              disabled={loading}
              className="mt-4 w-full py-3 bg-blue-500 text-white font-medium rounded-xl hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? '压缩中...' : '🔧 开始压缩'}
            </button>
          </div>
        )}

        {/* 加载中 */}
        {loading && (
          <div className="mt-6 bg-white rounded-2xl p-12 text-center shadow-sm">
            <div className="animate-spin text-4xl mb-4">⚙️</div>
            <p className="text-gray-500">正在压缩...</p>
          </div>
        )}

        {/* 错误提示 */}
        {error && (
          <div className="mt-6 bg-red-50 border border-red-200 rounded-2xl p-4 text-red-600 text-sm">
            ⚠️ {error}
          </div>
        )}

        {/* 结果 */}
        {result && !loading && (
          <div className="mt-6 bg-white rounded-2xl p-6 shadow-sm">
            <h2 className="text-lg font-bold text-gray-800 mb-4">✅ 压缩完成</h2>

            {/* 对比 */}
            <div className="grid grid-cols-3 gap-3 mb-6">
              <div className="bg-gray-50 rounded-xl p-4 text-center">
                <p className="text-xs text-gray-400 mb-1">原始大小</p>
                <p className="text-lg font-bold text-gray-700">{formatSize(result.originalSize)}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-4 text-center">
                <p className="text-xs text-gray-400 mb-1">压缩后</p>
                <p className="text-lg font-bold text-gray-700">{formatSize(result.compressedSize)}</p>
              </div>
              <div className="bg-green-50 rounded-xl p-4 text-center">
                <p className="text-xs text-green-500 mb-1">节省</p>
                <p className="text-lg font-bold text-green-600">
                  {result.alreadyOptimized ? '已最优' : `${result.savedPercent}%`}
                </p>
              </div>
            </div>

            {/* 预览 */}
            {result.image && (
              <img
                src={result.image}
                alt="压缩结果"
                className="max-h-64 mx-auto rounded-lg shadow mb-4"
              />
            )}

            <div className="flex gap-3">
              <button
                onClick={handleDownload}
                className="flex-1 py-3 bg-green-500 text-white font-medium rounded-xl hover:bg-green-600 transition-colors"
              >
                📥 下载压缩图片
              </button>
              <button
                onClick={handleReset}
                className="px-6 py-3 bg-gray-100 text-gray-600 font-medium rounded-xl hover:bg-gray-200 transition-colors"
              >
                再来一张
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
