# New Feature APIs (Divine Bhakti Backend)

All responses follow the existing `{ success: true/false, ... }` JSON format.

## 1. Poster Templates (`/api/posters`)
- `GET /api/posters?category=Suvichar` — Public list of active templates
- `POST /api/posters` — Admin (`Bearer <admin_token>`) create template
- `PUT /api/posters/:id` — Admin update template
- `DELETE /api/posters/:id` — Admin delete template

## 2. Bhakti Status Reels (`/api/status-reels`)
- `GET /api/status-reels?deity=Shiva` — Public list
- `POST /api/status-reels/:id/like` — User (`Bearer <user_token>`) toggle like
- `POST /api/status-reels` — Admin create reel
- `DELETE /api/status-reels/:id` — Admin delete reel

## 3. Live Darshan & Temples (`/api/temples`)
- `GET /api/temples?city=अयोध्या` — Public list (supports `?city=`)
- `GET /api/temples/:id` — Public temple detail
- `POST /api/temples` — Admin create temple
- `PUT /api/temples/:id` — Admin update temple
- `DELETE /api/temples/:id` — Admin delete temple

## 4. Dharmik Quiz (`/api/quiz`)
- `GET /api/quiz/questions?category=रामायण&limit=20` — Public questions
- `GET /api/quiz/leaderboard` — Public top 20 leaderboard
- `POST /api/quiz/submit` — User submit `{ answers: [{ questionId, selectedIndex }] }` (updates `quizHighScore` & `punyaPoints`)
- `POST /api/quiz/questions` — Admin add question
- `DELETE /api/quiz/questions/:id` — Admin delete question

## 5. Vrat Katha & Puja Vidhi (`/api/vrat-katha`)
- `GET /api/vrat-katha` — Public list
- `GET /api/vrat-katha/:idOrSlug` — Public detail (supports Mongo `_id` or `slug`)
- `POST /api/vrat-katha` — Admin create
- `PUT /api/vrat-katha/:id` — Admin update
- `DELETE /api/vrat-katha/:id` — Admin delete

## 6. Bal Sanskar Corner (`/api/bal-sanskar`)
- `GET /api/bal-sanskar?type=shloka|story` — Public list
- `POST /api/bal-sanskar` — Admin create
- `DELETE /api/bal-sanskar/:id` — Admin delete

## 7. Choghadiya, Shubh Muhurat & Basic Kundli (`/api/panchang`)
- `GET /api/panchang/choghadiya?city=दिल्ली` — Public day slots with IST active slot
- `GET /api/panchang/muhurats` — Public upcoming auspicious muhurats
- `POST /api/panchang/kundli` — Public `{ name, dob: "YYYY-MM-DD" }` → Rashi, Planet, Lucky Color/Number/Day, Mantra

## 8. User Progress, Jaap, Lekhan, Sankalp, Favorites & Downloads
- `GET /api/jaap/global` — Public community Ram Naam Mahasankalp counter
- `GET /api/user/progress` — User full synced progress
- `PUT /api/user/preferences` — User update `{ ishtaDevtaName, ishtaDevtaMantra, jaapTarget, gitaBookmarkChapter }`
- `POST /api/user/jaap/sync` — User `{ increment, jaapTarget? }` (atomically updates `jaapToday`, `jaapTotal`, `jaapStreak` & `GlobalJaap`)
- `POST /api/user/lekhan/sync` — User `{ countDelta, pagesDelta }`
- `POST /api/user/sankalp/toggle` — User `{ taskId, points? }`
- `GET /api/user/certificate` — User Jaap Milestone Certificate JSON
- `POST /api/user/favorites/toggle` — User `{ itemId }`
- `POST /api/user/downloads` — User `{ itemId, title, subtitle, type, imageUrl, audioUrl }`
- `DELETE /api/user/downloads/:itemId` — User remove download entry
