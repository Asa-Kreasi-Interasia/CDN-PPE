# Setup Nginx CDN di Arch Linux

## Langkah-langkah Setup

### 1. Install Nginx (jika belum)

```bash
sudo pacman -S nginx
```

### 2. Buat Direktori Cache

```bash
sudo mkdir -p /var/cache/nginx/hls
sudo chown -R http:http /var/cache/nginx/hls
sudo chmod -R 755 /var/cache/nginx/hls
```

### 3. Pastikan Log Directory Ada

```bash
sudo mkdir -p /var/log/nginx
sudo chown -R http:http /var/log/nginx
```

### 4. Copy Konfigurasi Nginx

```bash
# Backup konfigurasi lama
sudo cp /etc/nginx/nginx.conf /etc/nginx/nginx.conf.backup

# Copy konfigurasi baru
sudo cp /home/dimas/dimas/CDN-PPE/nginx/nginx.conf /etc/nginx/nginx.conf
```

### 5. Test Konfigurasi

```bash
sudo nginx -t
```

### 6. Start/Restart Nginx

```bash
# Start nginx
sudo systemctl start nginx

# atau Restart jika sudah jalan
sudo systemctl restart nginx

# Enable auto-start saat boot
sudo systemctl enable nginx
```

### 7. Cek Status Nginx

```bash
sudo systemctl status nginx
```

## Perintah Berguna

### Cek Log Nginx

```bash
# Access log
sudo tail -f /var/log/nginx/access.log

# Error log
sudo tail -f /var/log/nginx/error.log
```

### Clear Cache Manual

```bash
sudo rm -rf /var/cache/nginx/hls/*
```

### Reload Konfigurasi Tanpa Downtime

```bash
sudo nginx -s reload
```

### Stop Nginx

```bash
sudo systemctl stop nginx
```

## Testing CDN

### Test Health Check

```bash
curl http://localhost:8080/nginx-health
```

### Test dengan Stream ID 1

```bash
# Test playlist
curl -v http://localhost:8080/live/1/index.m3u8

# Lihat cache status di header response
curl -I http://localhost:8080/live/1/index.m3u8
```

### Monitor Cache

```bash
# Lihat ukuran cache
du -sh /var/cache/nginx/hls

# Lihat file yang di-cache
find /var/cache/nginx/hls -type f
```

## Troubleshooting

### Nginx tidak bisa start

```bash
# Cek error detail
sudo journalctl -xeu nginx

# Test config
sudo nginx -t
```

### Permission denied untuk cache

```bash
sudo chown -R http:http /var/cache/nginx/hls
sudo chmod -R 755 /var/cache/nginx/hls
```

### Port 8080 sudah dipakai

```bash
# Cek port yang dipakai
sudo netstat -tlnp | grep 8080
# atau
sudo ss -tlnp | grep 8080

# Kill process jika perlu
sudo kill <PID>
```

## Perbedaan dengan Windows

| Aspek           | Windows                    | Arch Linux              |
| --------------- | -------------------------- | ----------------------- |
| User            | (tidak ada)                | `http`                  |
| Cache Path      | `C:/nginx/cache/hls`       | `/var/cache/nginx/hls`  |
| Log Path        | `logs/`                    | `/var/log/nginx/`       |
| Config Path     | `C:/nginx/conf/nginx.conf` | `/etc/nginx/nginx.conf` |
| Service Control | Manual start               | `systemctl`             |

## Next Steps

Setelah nginx berjalan:

1. Start backend Node.js server (port 5000)
2. Start RTSP server (port 5001) jika diperlukan
3. Test streaming via browser
