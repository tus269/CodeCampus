-- File: database/migrations/001_add_oj_schema.sql
-- Tham khảo cấu trúc từ https://github.com/QingdaoU/OnlineJudge (problem, submission, user)
-- Hướng dẫn Rollback:
-- DROP TABLE IF EXISTS chat_messages;
-- DROP TABLE IF EXISTS submissions;
-- DROP TABLE IF EXISTS problems;
-- DROP TABLE IF EXISTS users;

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    email TEXT UNIQUE,
    xp INTEGER DEFAULT 1280,
    level INTEGER DEFAULT 8,
    streak_days INTEGER DEFAULT 7,
    problem_permission TEXT DEFAULT 'None',
    create_time DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS problems (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    _id TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    input_description TEXT NOT NULL,
    output_description TEXT NOT NULL,
    samples TEXT NOT NULL,              -- JSON array: [{"input": "...", "output": "...", "explanation": "..."}]
    constraints_text TEXT DEFAULT '',
    time_limit INTEGER DEFAULT 1000,    -- ms (QingdaoU standard)
    memory_limit INTEGER DEFAULT 256,   -- MB (QingdaoU standard)
    difficulty TEXT DEFAULT 'Easy',     -- Easy | Medium | Hard
    tags TEXT DEFAULT '[]',             -- JSON array
    acceptance INTEGER DEFAULT 60,
    xp INTEGER DEFAULT 40,
    starter_code TEXT DEFAULT '{}',     -- JSON map by language
    create_time DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    problem_id INTEGER NOT NULL,
    user_id INTEGER DEFAULT 1,
    language TEXT NOT NULL,
    code TEXT NOT NULL,
    result INTEGER DEFAULT 0,           -- 0: Accepted, -1: Wrong Answer, 6: Pending (QingdaoU standard)
    runtime_ms INTEGER DEFAULT 34,
    memory_mb REAL DEFAULT 14.2,
    info TEXT DEFAULT '{}',
    create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (problem_id) REFERENCES problems(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    problem_id INTEGER NOT NULL,
    user_id INTEGER DEFAULT 1,
    role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (problem_id) REFERENCES problems(id) ON DELETE CASCADE
);

-- ==========================================
-- SEED DATA MẪU
-- ==========================================
INSERT OR IGNORE INTO users (id, username, email, xp, level, streak_days) VALUES
(1, 'alex_chen', 'alex@codecampus.edu', 1280, 8, 7);

INSERT OR IGNORE INTO problems (
    id, _id, slug, title, description, input_description, output_description,
    samples, constraints_text, time_limit, memory_limit, difficulty, tags, acceptance, xp
) VALUES
(
    1,
    'OJ-001',
    'hello-world',
    'Hello World',
    'Viết hàm trả về chuỗi chào mừng chuẩn của đấu trường thuật toán CodeCampus.',
    'Không có tham số đầu vào hoặc nhận một tên người dùng dạng chuỗi.',
    'Trả về chuỗi "Hello, CodeCampus!".',
    '[{"input": "()", "output": "\"Hello, CodeCampus!\"", "explanation": "Chuỗi chào mặc định."}]',
    'Thời gian chạy O(1) · Bộ nhớ O(1)',
    1000, 256, 'Easy', '["Basics"]', 92, 20
),
(
    2,
    'OJ-002',
    'two-sum',
    'Two Sum',
    'Cho mảng số nguyên nums và một số nguyên target, hãy trả về chỉ số của hai phần tử sao cho tổng của chúng bằng target.',
    'nums: mảng số nguyên, target: số nguyên đích.',
    'Mảng gồm 2 chỉ số [i, j] (i != j).',
    '[{"input": "nums = [2, 7, 11, 15], target = 9", "output": "[0, 1]", "explanation": "nums[0] + nums[1] == 9"}, {"input": "nums = [3, 2, 4], target = 6", "output": "[1, 2]"}]',
    '2 <= nums.length <= 10^4 · -10^9 <= nums[i], target <= 10^9',
    1000, 256, 'Easy', '["Arrays", "Hash Map"]', 61, 40
),
(
    3,
    'OJ-003',
    'valid-parentheses',
    'Valid Parentheses',
    'Cho chuỗi s chỉ chứa các ký tự ngoặc (), {}, []. Hãy kiểm tra xem các dấu ngoặc có đóng mở đúng thứ tự và đúng cặp hay không.',
    'Chuỗi s gồm các ký tự ngoặc.',
    'true nếu hợp lệ, false nếu không hợp lệ.',
    '[{"input": "s = \"()[]{}\"", "output": "true"}, {"input": "s = \"(]\"", "output": "false"}]',
    '1 <= s.length <= 10^4',
    1000, 256, 'Easy', '["Stack", "Strings"]', 58, 45
),
(
    7,
    'OJ-007',
    'maximum-subarray',
    'Maximum Subarray',
    'Tìm dãy con liên tiếp không rỗng có tổng lớn nhất trong mảng số nguyên nums và trả về tổng đó.',
    'Mảng số nguyên nums.',
    'Số nguyên biểu thị tổng lớn nhất.',
    '[{"input": "nums = [-2,1,-3,4,-1,2,1,-5,4]", "output": "6", "explanation": "Dãy con [4,-1,2,1] có tổng lớn nhất là 6."}]',
    '1 <= nums.length <= 10^5 · -10^4 <= nums[i] <= 10^4',
    1000, 256, 'Medium', '["DP", "Arrays"]', 54, 80
);
