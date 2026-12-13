# Test Script: Trending Posts Feature

## 🧪 Quick Testing Guide

### Step 1: Start Backend
```bash
cd socialhub-backend
./mvnw spring-boot:run
```

### Step 2: Start Frontend
```bash
cd socialhub-frontend
npm run dev
```

### Step 3: Seed Test Data
```bash
# POST request to seed data
curl -X POST http://localhost:8080/api/dev/seed

# Or use browser/Postman:
POST http://localhost:8080/api/dev/seed
```

This will create:
- 20 users with Vietnamese names
- 50+ posts with engagement data
- Comments, likes, bookmarks, follows
- Realistic timestamps

### Step 4: Test API Endpoint

#### Get Trending Posts
```bash
curl http://localhost:8080/api/discover/popular-posts?limit=10
```

**Expected Response:**
```json
{
  "success": true,
  "message": "Popular posts retrieved successfully",
  "data": [
    {
      "post": {
        "id": "...",
        "content": "...",
        "likes": 45,
        "comments": 12,
        "reposts": 8,
        "shares": 5
      },
      "totalEngagement": 70,
      "engagementScore": 83.0,
      "trend": "trending"
    }
  ]
}
```

### Step 5: Verify Scoring Logic

#### Manual Calculation
For a post with:
- 10 likes
- 5 comments  
- 3 reposts
- 2 shares

**Expected Score:**
```
Score = (10 × 1) + (5 × 2) + (3 × 3) + (2 × 3)
      = 10 + 10 + 9 + 6
      = 35.0
```

Check the API response to verify `engagementScore` matches.

### Step 6: Test UI

1. Open browser: `http://localhost:5173`
2. Navigate to **Discover** page (Search icon in nav)
3. Click **Popular Posts** tab

**Verify:**
- [ ] Top 3 posts have orange/red "HOT" badge with flame icon
- [ ] Posts with high engagement show "🔥 Trending" badge
- [ ] Engagement count displays below each post
- [ ] Posts are sorted by engagement score (highest first)
- [ ] Responsive layout works on mobile size
- [ ] Dark mode works correctly

### Step 7: Specific Test Cases

#### Test Case 1: High Engagement Post
Create a post with many interactions:

```bash
# In MongoDB or through UI:
# Create post with 50 likes, 20 comments, 10 reposts, 5 shares
# Expected Score = (50×1) + (20×2) + (10×3) + (5×3) = 50+40+30+15 = 135
```

**Verify:**
- Should appear at top of trending list
- Should have both "HOT" and "🔥 Trending" badges

#### Test Case 2: Repost vs Comment Weight
Compare two posts:

**Post A:**
- 0 likes
- 10 comments
- 0 reposts
- 0 shares
- Score = 20

**Post B:**
- 0 likes
- 0 comments
- 7 reposts
- 0 shares
- Score = 21

**Expected:** Post B should rank higher (repost weight is stronger)

#### Test Case 3: Time-based Tie Breaking
Two posts with same score:

**Post A:** Score 50, created yesterday
**Post B:** Score 50, created today

**Expected:** Post B should appear first (newer wins)

#### Test Case 4: Private Post Filtering
Create posts with different visibility:

**Post A:** PUBLIC, score 100
**Post B:** PRIVATE, score 200
**Post C:** FOLLOWERS, score 150

**Expected:** Only Post A appears in trending (PUBLIC only)

#### Test Case 5: Own Posts Excluded
1. Login as user1
2. Create post with high engagement
3. Navigate to Discover page

**Expected:** User's own post does NOT appear in trending list

## 🔍 Debugging Tips

### Check MongoDB Data
```javascript
// In MongoDB Compass or mongosh:
db.posts.aggregate([
  { $match: { visibility: "PUBLIC" }},
  { $project: {
      content: 1,
      likeCount: 1,
      commentCount: 1,
      repostCount: 1,
      shareCount: 1,
      score: {
        $add: [
          "$likeCount",
          { $multiply: ["$commentCount", 2] },
          { $multiply: ["$repostCount", 3] },
          { $multiply: ["$shareCount", 3] }
        ]
      }
  }},
  { $sort: { score: -1 }},
  { $limit: 10 }
])
```

### Check Backend Logs
```bash
# Look for log lines like:
# GET /api/discover/popular-posts, limit=10
# Popular posts retrieved successfully
```

### Check Frontend Network Tab
1. Open DevTools (F12)
2. Go to Network tab
3. Navigate to Discover page
4. Find request to `/api/discover/popular-posts`
5. Check response data

### Common Issues

**Issue 1: No posts showing**
- Check if posts exist: `db.posts.countDocuments({visibility: "PUBLIC"})`
- Check if posts are within 30 days
- Try seeding data again

**Issue 2: Scores seem wrong**
- Verify calculation in backend logs
- Check if all 4 engagement fields exist on posts
- Confirm weights in `RecommendationService.java`

**Issue 3: HOT badge not showing**
- Check if at least 3 posts returned
- Verify CSS classes and Tailwind config
- Check z-index stacking

**Issue 4: Dark mode styling broken**
- Check `dark:` prefixes in Tailwind classes
- Verify theme toggle works
- Clear browser cache

## 📊 Expected Results Summary

### Backend
- ✅ Posts sorted by weighted engagement score
- ✅ Score calculation includes all 4 metrics
- ✅ Only PUBLIC posts from last 30 days
- ✅ Current user's posts excluded
- ✅ Tie-breaking by creation date

### Frontend
- ✅ HOT badge on top 3 posts (animated)
- ✅ Trending badge on high engagement posts
- ✅ Total engagement count displayed
- ✅ Smooth animations (pulse, bounce)
- ✅ Responsive on mobile
- ✅ Dark mode support

## 🎯 Success Checklist

Basic Functionality:
- [ ] API returns posts sorted by engagement score
- [ ] Score calculation correct (manual verification)
- [ ] Only PUBLIC posts returned
- [ ] Posts from last 30 days only

UI Features:
- [ ] HOT badge visible on top 3 posts
- [ ] Trending badge on posts with score ≥ 20
- [ ] Engagement count displayed correctly
- [ ] Flame icon animates (bounce)
- [ ] Badge pulses smoothly

Edge Cases:
- [ ] Empty state shows when no posts
- [ ] Loading state works
- [ ] Error handling works
- [ ] Works when not logged in
- [ ] Works in dark mode

Performance:
- [ ] API responds quickly (< 500ms)
- [ ] No N+1 query issues
- [ ] Frontend renders smoothly
- [ ] No console errors

---

**Ready to test!** 🚀

If all checks pass, TASK 10 is complete.
