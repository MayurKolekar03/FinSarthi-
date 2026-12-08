const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Include .onnx and .ort model files in Metro asset extensions
config.resolver.assetExts.push('onnx', 'ort');

// Exclude unused model variants from bundling
// model.onnx (22MB INT8 quantized) is the ONLY model loaded by mlService.ts
// model_fp32.onnx and model_int8.onnx are deleted; this guard prevents
// accidental re-addition from ever being bundled.
config.resolver.blockList = [
  /assets\/models\/model_fp32\.onnx/,
  /assets\/models\/model_int8\.onnx/,
];

module.exports = config;
