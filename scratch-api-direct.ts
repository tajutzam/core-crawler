import fs from 'fs';
import axios from 'axios';

async function run() {
    try {
        const session = JSON.parse(fs.readFileSync('instagram-session.json', 'utf8'));
        const cookies = session.cookies.map((c: any) => `${c.name}=${c.value}`).join('; ');

        console.log('Fetching hashtag data...');
        const res = await axios.get('https://www.instagram.com/api/v1/tags/web_info/?tag_name=kuliner', {
            headers: {
                'cookie': cookies,
                'x-ig-app-id': '936619743392459',
                'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
        });
        
        fs.writeFileSync('hashtag_api.json', JSON.stringify(res.data, null, 2));
        console.log('Saved hashtag_api.json');

        console.log('Fetching post data...');
        // Let's find the media ID of a post: DYRmPFNBdqT
        // For post API, you usually need the shortcode or media id.
        // Actually, GraphQL is used for post details. We can just use standard /p/SHORTCODE/?__a=1&__d=dis
        const resPost = await axios.get('https://www.instagram.com/p/DYRmPFNBdqT/?__a=1&__d=dis', {
            headers: {
                'cookie': cookies,
                'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
        });
        
        fs.writeFileSync('post_api.json', JSON.stringify(resPost.data, null, 2));
        console.log('Saved post_api.json');

    } catch (e: any) {
        console.error(e.message);
        if (e.response) {
            console.error(e.response.data);
        }
    }
}

run();
