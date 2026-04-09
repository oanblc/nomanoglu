import React, { useRef, forwardRef, useImperativeHandle } from 'react';
import { StyleSheet, Platform } from 'react-native';
import { WebView } from 'react-native-webview';

const htmlContent = `
<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<style>
  * { margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #fff; touch-action: none; -webkit-touch-callout: none; -webkit-user-select: none; }
  canvas { position: absolute; top: 0; left: 0; touch-action: none; }
</style>
</head>
<body>
<canvas id="c"></canvas>
<script>
(function() {
  var c = document.getElementById('c');
  var ctx = c.getContext('2d');
  var drawing = false;
  var hasContent = false;
  var lastX = 0, lastY = 0;
  var paths = [];
  var currentPath = [];

  function init() {
    c.width = document.body.clientWidth;
    c.height = document.body.clientHeight;
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    redraw();
  }

  function redraw() {
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (var i = 0; i < paths.length; i++) {
      var p = paths[i];
      if (p.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(p[0].x, p[0].y);
      for (var j = 1; j < p.length; j++) {
        ctx.lineTo(p[j].x, p[j].y);
      }
      ctx.stroke();
    }
  }

  function getXY(e) {
    var rect = c.getBoundingClientRect();
    if (e.touches && e.touches.length > 0) {
      return { x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top };
    }
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function startDraw(e) {
    e.preventDefault();
    e.stopPropagation();
    drawing = true;
    hasContent = true;
    var pos = getXY(e);
    lastX = pos.x;
    lastY = pos.y;
    currentPath = [{ x: lastX, y: lastY }];
    ctx.beginPath();
    ctx.moveTo(lastX, lastY);
    // Draw a dot for single taps
    ctx.lineTo(lastX + 0.1, lastY + 0.1);
    ctx.stroke();
    return false;
  }

  function moveDraw(e) {
    e.preventDefault();
    e.stopPropagation();
    if (!drawing) return false;
    var pos = getXY(e);
    ctx.beginPath();
    ctx.moveTo(lastX, lastY);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    lastX = pos.x;
    lastY = pos.y;
    currentPath.push({ x: pos.x, y: pos.y });
    return false;
  }

  function endDraw(e) {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    if (drawing && currentPath.length > 0) {
      paths.push(currentPath);
      currentPath = [];
    }
    drawing = false;
    return false;
  }

  // Touch events
  c.ontouchstart = startDraw;
  c.ontouchmove = moveDraw;
  c.ontouchend = endDraw;
  c.ontouchcancel = endDraw;

  // Mouse events (for simulator)
  c.onmousedown = startDraw;
  c.onmousemove = moveDraw;
  c.onmouseup = endDraw;
  c.onmouseleave = endDraw;

  // Also on body as fallback
  document.body.ontouchstart = function(e) {
    if (e.target === c) return;
    startDraw(e);
  };
  document.body.ontouchmove = function(e) {
    if (e.target === c) return;
    moveDraw(e);
  };

  // Message handling
  function handleMsg(msg) {
    if (msg === 'save') {
      if (!hasContent) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'empty' }));
      } else {
        var data = c.toDataURL('image/png');
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ok', data: data }));
      }
    } else if (msg === 'clear') {
      paths = [];
      currentPath = [];
      hasContent = false;
      drawing = false;
      init();
    }
  }

  window.addEventListener('message', function(e) { handleMsg(e.data); });
  document.addEventListener('message', function(e) { handleMsg(e.data); });

  // Init on load
  if (document.readyState === 'complete') {
    init();
  } else {
    window.addEventListener('load', init);
  }
  // Also try after a short delay as fallback
  setTimeout(init, 100);
  setTimeout(init, 500);
})();
</script>
</body>
</html>
`;

const SignaturePad = forwardRef(({ onOK, onEmpty, style }, ref) => {
  const webViewRef = useRef(null);

  useImperativeHandle(ref, () => ({
    readSignature: () => {
      webViewRef.current?.postMessage('save');
    },
    clearSignature: () => {
      webViewRef.current?.postMessage('clear');
    }
  }));

  const handleMessage = (event) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'ok') {
        onOK?.(msg.data);
      } else if (msg.type === 'empty') {
        onEmpty?.();
      }
    } catch (e) {
      // ignore parse errors
    }
  };

  return (
    <WebView
      ref={webViewRef}
      source={{ html: htmlContent }}
      style={[{ flex: 1, backgroundColor: '#FFFFFF' }, style]}
      scrollEnabled={false}
      bounces={false}
      javaScriptEnabled={true}
      originWhitelist={['*']}
      onMessage={handleMessage}
      allowsInlineMediaPlayback={true}
      mediaPlaybackRequiresUserAction={false}
      startInLoadingState={false}
      scalesPageToFit={Platform.OS === 'android'}
      allowFileAccess={true}
      mixedContentMode="always"
      overScrollMode="never"
    />
  );
});

export default SignaturePad;
