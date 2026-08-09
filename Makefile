# =============================================================================
# T2 (Think Twice) — Makefile
# =============================================================================

.PHONY: help setup up down dev prod restart logs test lint format clean

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?##' $(MAKEFILE_LIST) | sort | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'

setup: ## Copy .env.docker.example → .env (first time only)
	@if [ ! -f .env ]; then cp .env.docker.example .env && echo "Created .env — edit it to configure your setup"; else echo ".env already exists"; fi

up: ## Start the production stack with Docker Compose
	docker compose up -d

down: ## Stop the stack
	docker compose down

dev: ## Start the dev stack with hot-reload
	docker compose -f docker-compose.dev.yml up -d

restart: ## Restart the stack
	docker compose restart

logs: ## Tail logs from all services
	docker compose logs -f

test: ## Run all tests
	npm test

test:watch: ## Run tests in watch mode
	npm run test:watch

lint: ## Run ESLint
	npm run lint

format: ## Format all files with Prettier
	npm run format

clean: ## Remove all Docker containers, images, and volumes
	docker compose down -v
	docker system prune -f