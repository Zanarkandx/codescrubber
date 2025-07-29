# Docker Deployment Guide

This guide explains how to deploy the CodeScrubber text sanitization application using Docker.

## Prerequisites

- Docker installed on your system
- Docker Compose installed (usually comes with Docker Desktop)
- At least 2GB of available RAM
- Port 5000 available on your host machine

## Quick Start

### Option 1: Using Docker Compose (Recommended)

1. **Clone or download the project files**
   ```bash
   # If you have the source code
   cd your-project-directory
   ```

2. **Build and start the application**
   ```bash
   docker-compose up -d
   ```

3. **Access the application**
   - Open your browser and go to: **`http://localhost:6000`**
   - The application should be running with a PostgreSQL database
   - Note: Use `localhost:6000`, NOT any other domain name

4. **Stop the application**
   ```bash
   docker-compose down
   ```

### Option 2: Using Docker only (without database)

1. **Build the Docker image**
   ```bash
   docker build -t secure-clean .
   ```

2. **Run the container**
   ```bash
   docker run -d -p 6000:5000 --name secure-clean-app secure-clean
   ```

3. **Access the application**
   - Open your browser and go to: **`http://localhost:6000`**

4. **Stop the container**
   ```bash
   docker stop secure-clean-app
   docker rm secure-clean-app
   ```

## Configuration Options

### Environment Variables

You can customize the application using these environment variables:

- `NODE_ENV`: Set to `production` for production deployment
- `DATABASE_URL`: PostgreSQL connection string (if using external database)
- `PORT`: Port number (default: 5000)

### Using Custom Environment Variables

Create a `.env` file in your project directory:

```env
NODE_ENV=production
DATABASE_URL=postgresql://username:password@localhost:5432/sanitizer
PORT=5000
```

Then run with Docker Compose:
```bash
docker-compose --env-file .env up -d
```

## Production Deployment

### Security Recommendations

1. **Change default database credentials**
   ```yaml
   # In docker-compose.yml, update:
   environment:
     - POSTGRES_DB=your_db_name
     - POSTGRES_USER=your_username
     - POSTGRES_PASSWORD=your_secure_password
   ```

2. **Use external database** (recommended for production)
   ```bash
   # Remove the db service from docker-compose.yml
   # Set DATABASE_URL to your external PostgreSQL instance
   export DATABASE_URL="postgresql://user:pass@your-db-host:5432/dbname"
   docker-compose up -d
   ```

3. **Enable HTTPS** (use a reverse proxy like nginx)
   ```nginx
   server {
       listen 443 ssl;
       server_name your-domain.com;
       
       ssl_certificate /path/to/cert.pem;
       ssl_certificate_key /path/to/key.pem;
       
       location / {
           proxy_pass http://localhost:5000;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
       }
   }
   ```

### Resource Requirements

- **Minimum**: 1 CPU, 1GB RAM
- **Recommended**: 2 CPU, 2GB RAM
- **Storage**: 10GB for logs and database

### Monitoring and Logs

1. **View application logs**
   ```bash
   docker-compose logs -f app
   ```

2. **View database logs**
   ```bash
   docker-compose logs -f db
   ```

3. **Monitor resource usage**
   ```bash
   docker stats
   ```

## Troubleshooting

### Common Issues

1. **Port 6000 already in use**
   ```bash
   # Change the port mapping in docker-compose.yml
   ports:
     - "8080:5000"  # Use port 8080 instead
   ```

2. **Database connection errors**
   ```bash
   # Check database status
   docker-compose logs db
   
   # Restart the database
   docker-compose restart db
   ```

3. **Application won't start**
   ```bash
   # Check application logs
   docker-compose logs app
   
   # Rebuild the image
   docker-compose build --no-cache app
   docker-compose up -d
   ```

### Health Checks

The application includes basic health checking. You can verify it's running:

```bash
# Check if the application responds
curl http://localhost:6000

# Check container health
docker-compose ps
```

## Updating the Application

1. **Pull new changes**
   ```bash
   git pull origin main  # or download new files
   ```

2. **Rebuild and restart**
   ```bash
   docker-compose down
   docker-compose build --no-cache
   docker-compose up -d
   ```

## Backup and Recovery

### Database Backup
```bash
# Create backup
docker-compose exec db pg_dump -U sanitizer sanitizer > backup.sql

# Restore backup
docker-compose exec -T db psql -U sanitizer sanitizer < backup.sql
```

### Volume Backup
```bash
# Backup data volume
docker run --rm -v sanitizer_postgres_data:/data -v $(pwd):/backup alpine tar czf /backup/data_backup.tar.gz -C /data .

# Restore data volume
docker run --rm -v sanitizer_postgres_data:/data -v $(pwd):/backup alpine tar xzf /backup/data_backup.tar.gz -C /data
```

## Support

For issues related to Docker deployment:

1. Check the logs: `docker-compose logs`
2. Verify system requirements are met
3. Ensure all ports are available
4. Check Docker and Docker Compose versions

The application is designed for zero-persistence security, so no sensitive data is stored permanently.