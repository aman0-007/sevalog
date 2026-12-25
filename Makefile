# Shortcuts for development. "make" lists them.
.DEFAULT_GOAL := help
.PHONY: help setup dev lint test test-unit test-e2e docker-up docker-down docker-logs

help: ## Show this list
	@grep -E '^[a-z0-9-]+:.*##' $(MAKEFILE_LIST) | awk -F ':.*## ' '{printf "  %-14s %s\n", $$1, $$2}'

setup: ## Install packages and the test browser
	npm ci
	npx playwright install chromium

dev: ## Start the website on http://localhost:3000 (API_BASE_URL=... for another API)
	npm run dev

lint: ## Check the code style
	npm run lint

test: test-unit test-e2e ## Run all tests

test-unit: ## Server, helpers, and links between files
	npm run test:unit

test-e2e: ## Every page in a real browser, with a simulated API
	npm run test:e2e

docker-up: ## Build and start the website in Docker
	docker compose up --build -d --wait

docker-down: ## Stop it
	docker compose down

docker-logs: ## Follow the log
	docker compose logs -f
