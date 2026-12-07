package application

import (
	"bytes"
	"image"
	"image/color"
	"image/draw"
	_ "image/jpeg"
	"image/png"
)

// StripWhiteBackgroundToPNG 检测球队 Logo 是否带有纯白/近白底色；
// 若外缘绝大多数为近白色且原图无透明像素，则从四边做外缘连通洪泛抠图并柔化 1px 边缘、裁剪多余留白，
// 编码为无背景透明 PNG 返回 (pngBytes, true)。内部白色元素（如足球白格、队徽白底文字）完整保留。
// 若原图已含透明通道或非白底，返回 (nil, false) 保持原图不变。
func StripWhiteBackgroundToPNG(data []byte) ([]byte, bool) {
	src, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return nil, false
	}
	bounds := src.Bounds()
	w, h := bounds.Dx(), bounds.Dy()
	if w < 16 || h < 16 {
		return nil, false
	}

	rgba := image.NewRGBA(image.Rect(0, 0, w, h))
	draw.Draw(rgba, rgba.Bounds(), src, bounds.Min, draw.Src)

	// 1. 检查边缘是否已有透明像素或是否为白底
	borderTotal := 0
	borderWhite := 0
	checkBorder := func(x, y int) bool {
		c := rgba.RGBAAt(x, y)
		if c.A < 250 {
			return false
		}
		borderTotal++
		if isNearWhite(c.R, c.G, c.B) {
			borderWhite++
		}
		return true
	}
	for x := 0; x < w; x++ {
		if !checkBorder(x, 0) || !checkBorder(x, h-1) {
			return nil, false
		}
	}
	for y := 1; y < h-1; y++ {
		if !checkBorder(0, y) || !checkBorder(w-1, y) {
			return nil, false
		}
	}
	if borderTotal == 0 || float64(borderWhite)/float64(borderTotal) < 0.70 {
		return nil, false
	}

	// 2. 从外边缘四边 BFS 连通洪泛抠除近白背景（仅外连通区，绝不误删内部白色）
	visited := make([]bool, w*h)
	type pt struct{ x, y int }
	queue := make([]pt, 0, (w+h)*2)
	push := func(x, y int) {
		idx := y*w + x
		if visited[idx] {
			return
		}
		c := rgba.RGBAAt(x, y)
		if isNearWhite(c.R, c.G, c.B) {
			visited[idx] = true
			queue = append(queue, pt{x, y})
		}
	}
	for x := 0; x < w; x++ {
		push(x, 0)
		push(x, h-1)
	}
	for y := 1; y < h-1; y++ {
		push(0, y)
		push(w-1, y)
	}

	for head := 0; head < len(queue); head++ {
		p := queue[head]
		rgba.SetRGBA(p.x, p.y, color.RGBA{255, 255, 255, 0})
		if p.x > 0 {
			push(p.x-1, p.y)
		}
		if p.x+1 < w {
			push(p.x+1, p.y)
		}
		if p.y > 0 {
			push(p.x, p.y-1)
		}
		if p.y+1 < h {
			push(p.x, p.y+1)
		}
	}

	// 若整张图几乎全白，放弃抠图保持原样
	if len(queue) >= w*h*96/100 {
		return nil, false
	}

	// 3. 1px 外缘浅色锯齿柔化，减少暗夜背景下的白边毛刺
	for y := 1; y < h-1; y++ {
		for x := 1; x < w-1; x++ {
			if visited[y*w+x] {
				continue
			}
			if !(visited[y*w+x-1] || visited[y*w+x+1] || visited[(y-1)*w+x] || visited[(y+1)*w+x]) {
				continue
			}
			c := rgba.RGBAAt(x, y)
			lum := (int(c.R) + int(c.G) + int(c.B)) / 3
			spread := maxInt3(int(c.R), int(c.G), int(c.B)) - minInt3(int(c.R), int(c.G), int(c.B))
			if lum > 218 && spread <= 28 {
				alpha := (248 - lum) * 9
				if alpha < 0 {
					alpha = 0
				}
				if alpha > 255 {
					alpha = 255
				}
				rgba.SetRGBA(x, y, color.RGBA{c.R, c.G, c.B, uint8(alpha)})
			}
		}
	}

	// 4. 裁剪多余外圈透明留白（保留约 3% 安全边距）
	minX, minY, maxX, maxY := w, h, -1, -1
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			if rgba.RGBAAt(x, y).A > 8 {
				if x < minX {
					minX = x
				}
				if y < minY {
					minY = y
				}
				if x > maxX {
					maxX = x
				}
				if y > maxY {
					maxY = y
				}
			}
		}
	}
	if maxX < minX || maxY < minY {
		return nil, false
	}
	pad := maxInt(4, maxInt(maxX-minX, maxY-minY)/32)
	cropRect := image.Rect(
		maxInt(0, minX-pad),
		maxInt(0, minY-pad),
		minInt(w, maxX+1+pad),
		minInt(h, maxY+1+pad),
	)
	outImg := image.NewRGBA(image.Rect(0, 0, cropRect.Dx(), cropRect.Dy()))
	draw.Draw(outImg, outImg.Bounds(), rgba, cropRect.Min, draw.Src)

	var buf bytes.Buffer
	encoder := png.Encoder{CompressionLevel: png.BestCompression}
	if err := encoder.Encode(&buf, outImg); err != nil {
		return nil, false
	}
	return buf.Bytes(), true
}

func isNearWhite(r, g, b uint8) bool {
	if r < 234 || g < 234 || b < 234 {
		return false
	}
	return maxInt3(int(r), int(g), int(b))-minInt3(int(r), int(g), int(b)) <= 22
}

func maxInt(a, b int) int {
	if a > b {
		return a
	}
	return b
}

func minInt(a, b int) int {
	if a < b {
		return a
	}
	return b
}

func maxInt3(a, b, c int) int {
	return maxInt(a, maxInt(b, c))
}

func minInt3(a, b, c int) int {
	return minInt(a, minInt(b, c))
}
