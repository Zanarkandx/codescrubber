#!/bin/bash

# SecureClean Docker Deployment Script
# This script helps you easily deploy the SecureClean application using Docker

set -e

echo "🚀 SecureClean Docker Deployment Script"
echo "========================================"

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker first."
    echo "Visit: https://docs.docker.com/get-docker/"
    exit 1
fi

# Check if Docker Compose is installed
if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose is not installed. Please install Docker Compose first."
    echo "Visit: https://docs.docker.com/compose/install/"
    exit 1
fi

# Check if port 6000 is available
if lsof -Pi :6000 -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "⚠️  Port 6000 is already in use. Please stop the service using port 6000 or modify docker-compose.yml"
    echo "To check what's using port 6000: lsof -i :6000"
    exit 1
fi

echo "✅ Docker and Docker Compose are installed"
echo "✅ Port 6000 is available"
echo ""

# Menu for deployment options
echo "Select deployment option:"
echo "1) Full deployment with PostgreSQL database (recommended)"
echo "2) App only (without database)"
echo "3) Stop and remove all containers"
echo "4) View logs"
echo "5) Update application"
echo ""
read -p "Enter your choice (1-5): " choice

case $choice in
    1)
        echo "🔧 Starting full deployment with PostgreSQL..."
        
        # Check if .env file exists and create a default one if not
        if [ ! -f .env ]; then
            echo "📝 Creating default .env file..."
            cat > .env << EOF
NODE_ENV=production
DATABASE_URL=postgresql://sanitizer:sanitizer_password@db:5432/sanitizer
PORT=5000
EOF
            echo "✅ Created .env file with default settings"
        fi
        
        # Build and start services
        echo "🏗️  Building Docker images..."
        docker-compose build
        
        echo "🚀 Starting services..."
        docker-compose up -d
        
        echo "⏳ Waiting for services to start..."
        sleep 10
        
        # Check if services are running
        if docker-compose ps | grep -q "Up"; then
            echo "✅ Application deployed successfully!"
            echo "🌐 Access your application at: http://localhost:6000"
            echo "🗄️  Database is running on port 5432"
            echo ""
            echo "📝 To view logs: docker-compose logs -f"
            echo "⏹️  To stop: docker-compose down"
        else
            echo "❌ Something went wrong. Checking logs..."
            docker-compose logs
        fi
        ;;
        
    2)
        echo "🔧 Starting app-only deployment..."
        
        # Build image
        echo "🏗️  Building Docker image..."
        docker build -t secure-clean .
        
        # Run container
        echo "🚀 Starting container..."
        docker run -d -p 6000:5000 --name secure-clean-app secure-clean
        
        echo "⏳ Waiting for application to start..."
        sleep 5
        
        # Check if container is running
        if docker ps | grep -q "secure-clean-app"; then
            echo "✅ Application deployed successfully!"
            echo "🌐 Access your application at: http://localhost:6000"
            echo ""
            echo "📝 To view logs: docker logs secure-clean-app"
            echo "⏹️  To stop: docker stop secure-clean-app && docker rm secure-clean-app"
        else
            echo "❌ Something went wrong. Checking logs..."
            docker logs secure-clean-app
        fi
        ;;
        
    3)
        echo "🛑 Stopping and removing all containers..."
        
        # Stop docker-compose services
        if [ -f docker-compose.yml ]; then
            docker-compose down
        fi
        
        # Stop and remove standalone container
        if docker ps -a | grep -q "secure-clean-app"; then
            docker stop secure-clean-app 2>/dev/null || true
            docker rm secure-clean-app 2>/dev/null || true
        fi
        
        echo "✅ All containers stopped and removed"
        ;;
        
    4)
        echo "📝 Viewing logs..."
        echo "Choose log source:"
        echo "1) Docker Compose logs"
        echo "2) Standalone container logs"
        read -p "Enter choice (1-2): " log_choice
        
        case $log_choice in
            1)
                if [ -f docker-compose.yml ]; then
                    docker-compose logs -f
                else
                    echo "❌ docker-compose.yml not found"
                fi
                ;;
            2)
                if docker ps | grep -q "secure-clean-app"; then
                    docker logs -f secure-clean-app
                else
                    echo "❌ secure-clean-app container not found"
                fi
                ;;
        esac
        ;;
        
    5)
        echo "🔄 Updating application..."
        
        # Pull latest changes (if in git repo)
        if [ -d .git ]; then
            echo "📥 Pulling latest changes..."
            git pull origin main 2>/dev/null || echo "⚠️  Git pull failed or not in git repository"
        fi
        
        # Rebuild and restart
        echo "🏗️  Rebuilding application..."
        docker-compose down
        docker-compose build --no-cache
        docker-compose up -d
        
        echo "✅ Application updated and restarted"
        echo "🌐 Access your application at: http://localhost:6000"
        ;;
        
    *)
        echo "❌ Invalid choice. Please run the script again."
        exit 1
        ;;
esac

echo ""
echo "🎉 Deployment script completed!"
echo "📚 For more detailed information, see DOCKER_DEPLOYMENT.md"