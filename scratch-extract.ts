import { chromium } from 'playwright';

async function run() {
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
        storageState: 'instagram-session.json',
    });
    
    const page = await context.newPage();
    
    console.log('Navigating to post page...');
    await page.goto('https://www.instagram.com/p/DYRmPFNBdqT/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);
    
    const data = await page.evaluate(() => {
        const scripts = document.querySelectorAll('script[type="application/json"]');
        let found = null;
        for (const s of scripts) {
            const text = s.textContent || '';
            if (text.includes('xdt_shortcode_media')) {
                found = text;
                break;
            }
            if (text.includes('shortcode_media')) {
                found = text;
            }
        }
        return found;
    });

    console.log('Extracted Script Data:', data ? data.substring(0, 1000) : 'Not found');
    await browser.close();
}

run();
