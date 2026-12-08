package wechatcode

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path"
	"path/filepath"
	"strings"
)

// LocalStore 把小程序码写入本地 uploads 目录，经 /uploads 静态路径对外服务；
// 仅在未配置 MinIO 对象存储（如本机开发环境）时作为兜底，避免 /mini-code 接口 500。
type LocalStore struct {
	root          string
	publicBaseURL string
}

func NewLocalStore(root, publicBaseURL string) *LocalStore {
	return &LocalStore{
		root:          strings.TrimSpace(root),
		publicBaseURL: strings.TrimRight(strings.TrimSpace(publicBaseURL), "/"),
	}
}

func (s *LocalStore) Save(_ context.Context, objectKey, _ string, data []byte) (string, error) {
	if s.root == "" {
		return "", errors.New("local mini code upload directory is empty")
	}
	cleanKey := path.Clean("/" + strings.TrimSpace(objectKey))
	cleanKey = strings.TrimPrefix(cleanKey, "/")
	if cleanKey == "" || cleanKey == "." || strings.HasPrefix(cleanKey, "..") || strings.Contains(objectKey, "..") {
		return "", errors.New("invalid mini code object key")
	}
	target := filepath.Join(s.root, filepath.FromSlash(cleanKey))
	if err := os.MkdirAll(filepath.Dir(target), 0o755); err != nil {
		return "", fmt.Errorf("create mini code directory: %w", err)
	}
	if err := os.WriteFile(target, data, 0o644); err != nil {
		return "", fmt.Errorf("write mini code file: %w", err)
	}
	relURL := "/uploads/" + cleanKey
	if s.publicBaseURL != "" {
		return s.publicBaseURL + relURL, nil
	}
	return relURL, nil
}
