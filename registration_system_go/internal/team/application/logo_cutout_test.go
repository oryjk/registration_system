package application

import (
	"bytes"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"testing"
)

func TestStripWhiteBackgroundToPNG(t *testing.T) {
	t.Run("strips exterior white background while preserving interior white", func(t *testing.T) {
		img := image.NewRGBA(image.Rect(0, 0, 120, 120))
		// Pure white background
		for y := 0; y < 120; y++ {
			for x := 0; x < 120; x++ {
				img.SetRGBA(x, y, color.RGBA{255, 255, 255, 255})
			}
		}
		// Dark navy shield ring (20..99)
		for y := 20; y < 100; y++ {
			for x := 20; x < 100; x++ {
				img.SetRGBA(x, y, color.RGBA{20, 35, 80, 255})
			}
		}
		// Interior white center (45..74) must remain opaque!
		for y := 45; y < 75; y++ {
			for x := 45; x < 75; x++ {
				img.SetRGBA(x, y, color.RGBA{255, 255, 255, 255})
			}
		}
		var jpgBuf bytes.Buffer
		if err := jpeg.Encode(&jpgBuf, img, &jpeg.Options{Quality: 95}); err != nil {
			t.Fatalf("encode jpeg: %v", err)
		}

		out, ok := StripWhiteBackgroundToPNG(jpgBuf.Bytes())
		if !ok || len(out) == 0 {
			t.Fatalf("expected white-bg jpeg to be converted to transparent png")
		}
		decoded, err := png.Decode(bytes.NewReader(out))
		if err != nil {
			t.Fatalf("decode output png: %v", err)
		}
		b := decoded.Bounds()
		// Top-left corner of cropped padding should be transparent
		_, _, _, cornerA := decoded.At(b.Min.X, b.Min.Y).RGBA()
		if cornerA != 0 {
			t.Fatalf("expected transparent corner, got alpha=%d", cornerA)
		}
		// Center interior white must remain fully opaque
		_, _, _, centerA := decoded.At(b.Min.X+b.Dx()/2, b.Min.Y+b.Dy()/2).RGBA()
		if centerA < 0xf000 {
			t.Fatalf("expected opaque interior white, got alpha=%d", centerA)
		}
	})

	t.Run("skips non-white dark background images", func(t *testing.T) {
		img := image.NewRGBA(image.Rect(0, 0, 64, 64))
		for y := 0; y < 64; y++ {
			for x := 0; x < 64; x++ {
				img.SetRGBA(x, y, color.RGBA{18, 24, 52, 255})
			}
		}
		var buf bytes.Buffer
		_ = png.Encode(&buf, img)
		if _, ok := StripWhiteBackgroundToPNG(buf.Bytes()); ok {
			t.Fatalf("dark background logo should not be stripped")
		}
	})

	t.Run("skips already transparent png", func(t *testing.T) {
		img := image.NewRGBA(image.Rect(0, 0, 64, 64))
		for y := 16; y < 48; y++ {
			for x := 16; x < 48; x++ {
				img.SetRGBA(x, y, color.RGBA{220, 40, 40, 255})
			}
		}
		var buf bytes.Buffer
		_ = png.Encode(&buf, img)
		if _, ok := StripWhiteBackgroundToPNG(buf.Bytes()); ok {
			t.Fatalf("already transparent png should remain unchanged")
		}
	})
}
