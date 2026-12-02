# تشغيل المشروع للتجربة (Run for testing)

Requirements: PHP 8.3+ (8.4 recommended) with sqlite, Composer, Node 20+.

## API
```
cd apps/api
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
php artisan migrate --force
php artisan db:seed --class=GarmentOSQaSeeder --force   # demo data
php artisan serve --port=8000
```

## Web
```
cd apps/web
npm install
npm run dev     # opens on http://localhost:5173, proxies /api to port 8000
```

## Demo logins (password for all: `Password123!@#`)
- Platform admin: qa.superadmin@garmentos.test
- Factory owner (Nile): qa_nile.owner@garmentos.test
- Production manager: qa_nile.prod@garmentos.test
- Quality controller: qa_nile.qc@garmentos.test
- Store keeper: qa_nile.stock@garmentos.test
- Accountant: qa_nile.acct@garmentos.test
- CMT specialist factory: qa_delta.owner@garmentos.test

You can also register a new company from the login screen.

## Tests
```
cd apps/api && php vendor/bin/phpunit
cd apps/web && npx tsc -b
```

After pulling new code run `php artisan migrate`.
