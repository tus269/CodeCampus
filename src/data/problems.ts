import { Problem, ProblemDetail } from '../types'

export const problems: Problem[] = [
  { id: 1, slug: 'hello-world', title: { vi: 'Xin chào Thế giới (Hello World)', en: 'Hello World' }, difficulty: 'Easy', tags: ['Basics'], acceptance: 92, xp: 20, solved: true },
  { id: 2, slug: 'two-sum', title: { vi: 'Tổng hai số (Two Sum)', en: 'Two Sum' }, difficulty: 'Easy', tags: ['Arrays', 'Hash Map'], acceptance: 61, xp: 40, solved: true },
  { id: 3, slug: 'valid-parentheses', title: { vi: 'Dấu ngoặc hợp lệ', en: 'Valid Parentheses' }, difficulty: 'Easy', tags: ['Stack', 'Strings'], acceptance: 58, xp: 45 },
  { id: 4, slug: 'binary-search', title: { vi: 'Tìm kiếm nhị phân', en: 'Binary Search' }, difficulty: 'Easy', tags: ['Binary Search', 'Arrays'], acceptance: 73, xp: 40 },
  { id: 5, slug: 'reverse-linked-list', title: { vi: 'Đảo ngược danh sách liên kết', en: 'Reverse Linked List' }, difficulty: 'Easy', tags: ['Linked List'], acceptance: 69, xp: 50 },
  { id: 6, slug: 'merge-sorted-arrays', title: { vi: 'Trộn hai mảng đã sắp xếp', en: 'Merge Sorted Arrays' }, difficulty: 'Easy', tags: ['Arrays', 'Sorting'], acceptance: 65, xp: 45 },
  { id: 7, slug: 'maximum-subarray', title: { vi: 'Mảng con có tổng lớn nhất', en: 'Maximum Subarray' }, difficulty: 'Medium', tags: ['DP', 'Arrays'], acceptance: 54, xp: 80 },
  { id: 8, slug: 'longest-substring', title: { vi: 'Chuỗi con dài nhất không lặp ký tự', en: 'Longest Substring Without Repeating Characters' }, difficulty: 'Medium', tags: ['Strings', 'Sliding Window'], acceptance: 43, xp: 90 },
  { id: 9, slug: 'level-order-traversal', title: { vi: 'Duyệt cây nhị phân theo tầng', en: 'Binary Tree Level Order Traversal' }, difficulty: 'Medium', tags: ['Trees', 'BFS'], acceptance: 67, xp: 85 },
  { id: 10, slug: 'coin-change', title: { vi: 'Đổi tiền tối thiểu (Coin Change)', en: 'Coin Change' }, difficulty: 'Medium', tags: ['DP'], acceptance: 46, xp: 100 },
  { id: 11, slug: 'number-of-islands', title: { vi: 'Đếm số lượng đảo', en: 'Number of Islands' }, difficulty: 'Medium', tags: ['Graphs', 'DFS'], acceptance: 59, xp: 100 },
  { id: 12, slug: 'merge-intervals', title: { vi: 'Gộp các khoảng chồng lấp', en: 'Merge Intervals' }, difficulty: 'Medium', tags: ['Arrays', 'Sorting'], acceptance: 52, xp: 90 },
  { id: 13, slug: 'lru-cache', title: { vi: 'Bộ nhớ đệm LRU (LRU Cache)', en: 'LRU Cache' }, difficulty: 'Medium', tags: ['Design', 'Hash Map'], acceptance: 42, xp: 120 },
  { id: 14, slug: 'median-sorted-arrays', title: { vi: 'Trung vị của hai mảng đã sắp xếp', en: 'Median of Two Sorted Arrays' }, difficulty: 'Hard', tags: ['Binary Search', 'Arrays'], acceptance: 38, xp: 180 },
  { id: 15, slug: 'word-ladder', title: { vi: 'Thang biến đổi từ (Word Ladder)', en: 'Word Ladder' }, difficulty: 'Hard', tags: ['Graphs', 'BFS', 'Strings'], acceptance: 35, xp: 170 },
  { id: 16, slug: 'invert-binary-tree', title: { vi: 'Lật ngược cây nhị phân', en: 'Invert Binary Tree' }, difficulty: 'Easy', tags: ['Trees', 'DFS'], acceptance: 78, xp: 40 },
  { id: 17, slug: 'best-time-to-buy-and-sell-stock', title: { vi: 'Thời điểm mua bán cổ phiếu tốt nhất', en: 'Best Time to Buy and Sell Stock' }, difficulty: 'Easy', tags: ['Arrays', 'Greedy'], acceptance: 62, xp: 45 },
  { id: 18, slug: 'climbing-stairs', title: { vi: 'Leo cầu thang', en: 'Climbing Stairs' }, difficulty: 'Easy', tags: ['DP', 'Math'], acceptance: 55, xp: 40 },
  { id: 19, slug: 'symmetric-tree', title: { vi: 'Cây nhị phân đối xứng', en: 'Symmetric Tree' }, difficulty: 'Easy', tags: ['Trees', 'BFS'], acceptance: 57, xp: 45 },
  { id: 20, slug: 'linked-list-cycle', title: { vi: 'Phát hiện chu trình trong danh sách liên kết', en: 'Linked List Cycle' }, difficulty: 'Easy', tags: ['Linked List', 'Two Pointers'], acceptance: 51, xp: 45 },
  { id: 21, slug: 'maximum-depth-of-binary-tree', title: { vi: 'Độ sâu tối đa của cây nhị phân', en: 'Maximum Depth of Binary Tree' }, difficulty: 'Easy', tags: ['Trees', 'DFS'], acceptance: 75, xp: 35 },
  { id: 22, slug: 'single-number', title: { vi: 'Phần tử xuất hiện một lần', en: 'Single Number' }, difficulty: 'Easy', tags: ['Bit Manipulation', 'Arrays'], acceptance: 73, xp: 40 },
  { id: 23, slug: 'majority-element', title: { vi: 'Phần tử chiếm đa số', en: 'Majority Element' }, difficulty: 'Easy', tags: ['Arrays', 'Hash Map'], acceptance: 66, xp: 40 },
  { id: 24, slug: 'reverse-string', title: { vi: 'Đảo ngược chuỗi ký tự', en: 'Reverse String' }, difficulty: 'Easy', tags: ['Two Pointers', 'Strings'], acceptance: 82, xp: 25 },
  { id: 25, slug: 'contains-duplicate', title: { vi: 'Kiểm tra phần tử trùng lặp', en: 'Contains Duplicate' }, difficulty: 'Easy', tags: ['Arrays', 'Hash Map'], acceptance: 63, xp: 35 },
  { id: 26, slug: 'move-zeroes', title: { vi: 'Dồn số 0 về cuối mảng', en: 'Move Zeroes' }, difficulty: 'Easy', tags: ['Arrays', 'Two Pointers'], acceptance: 64, xp: 40 },
  { id: 27, slug: 'diameter-of-binary-tree', title: { vi: 'Đường kính của cây nhị phân', en: 'Diameter of Binary Tree' }, difficulty: 'Easy', tags: ['Trees', 'DFS'], acceptance: 60, xp: 45 },
  { id: 28, slug: 'palindrome-number', title: { vi: 'Số đối xứng (Palindrome)', en: 'Palindrome Number' }, difficulty: 'Easy', tags: ['Math'], acceptance: 56, xp: 35 },
  { id: 29, slug: 'roman-to-integer', title: { vi: 'Chuyển số La Mã sang số nguyên', en: 'Roman to Integer' }, difficulty: 'Easy', tags: ['Hash Map', 'Strings'], acceptance: 61, xp: 35 },
  { id: 30, slug: 'longest-common-prefix', title: { vi: 'Tiền tố chung dài nhất', en: 'Longest Common Prefix' }, difficulty: 'Easy', tags: ['Strings'], acceptance: 44, xp: 40 },
  { id: 31, slug: 'add-two-numbers', title: { vi: 'Cộng hai số trên danh sách liên kết', en: 'Add Two Numbers' }, difficulty: 'Medium', tags: ['Linked List', 'Math'], acceptance: 44, xp: 85 },
  { id: 32, slug: 'longest-palindromic-substring', title: { vi: 'Chuỗi con đối xứng dài nhất', en: 'Longest Palindromic Substring' }, difficulty: 'Medium', tags: ['Strings', 'DP'], acceptance: 34, xp: 95 },
  { id: 33, slug: 'container-with-most-water', title: { vi: 'Bình chứa nhiều nước nhất', en: 'Container With Most Water' }, difficulty: 'Medium', tags: ['Two Pointers', 'Greedy'], acceptance: 56, xp: 90 },
  { id: 34, slug: 'three-sum', title: { vi: 'Tổng ba số bằng 0 (3Sum)', en: '3Sum' }, difficulty: 'Medium', tags: ['Arrays', 'Two Pointers'], acceptance: 35, xp: 95 },
  { id: 35, slug: 'letter-combinations', title: { vi: 'Tổ hợp chữ cái từ bàn phím điện thoại', en: 'Letter Combinations of a Phone Number' }, difficulty: 'Medium', tags: ['Backtracking', 'Strings'], acceptance: 60, xp: 85 },
  { id: 36, slug: 'remove-nth-node', title: { vi: 'Xóa nút thứ N tính từ cuối danh sách', en: 'Remove Nth Node From End of List' }, difficulty: 'Medium', tags: ['Linked List', 'Two Pointers'], acceptance: 46, xp: 85 },
  { id: 37, slug: 'generate-parentheses', title: { vi: 'Sinh các cặp ngoặc hợp lệ', en: 'Generate Parentheses' }, difficulty: 'Medium', tags: ['Backtracking', 'Strings'], acceptance: 75, xp: 90 },
  { id: 38, slug: 'next-permutation', title: { vi: 'Hoán vị kế tiếp', en: 'Next Permutation' }, difficulty: 'Medium', tags: ['Arrays', 'Two Pointers'], acceptance: 40, xp: 100 },
  { id: 39, slug: 'search-rotated-sorted-array', title: { vi: 'Tìm kiếm trong mảng sắp xếp bị xoay', en: 'Search in Rotated Sorted Array' }, difficulty: 'Medium', tags: ['Binary Search', 'Arrays'], acceptance: 41, xp: 95 },
  { id: 40, slug: 'combination-sum', title: { vi: 'Tổ hợp có tổng bằng đích', en: 'Combination Sum' }, difficulty: 'Medium', tags: ['Backtracking', 'Arrays'], acceptance: 72, xp: 95 },
  { id: 41, slug: 'permutations', title: { vi: 'Liệt kê mọi hoán vị', en: 'Permutations' }, difficulty: 'Medium', tags: ['Backtracking'], acceptance: 79, xp: 90 },
  { id: 42, slug: 'rotate-image', title: { vi: 'Xoay ma trận ảnh 90 độ', en: 'Rotate Image' }, difficulty: 'Medium', tags: ['Matrix', 'Math'], acceptance: 75, xp: 90 },
  { id: 43, slug: 'group-anagrams', title: { vi: 'Nhóm các từ đảo chữ (Anagrams)', en: 'Group Anagrams' }, difficulty: 'Medium', tags: ['Hash Map', 'Strings'], acceptance: 69, xp: 85 },
  { id: 44, slug: 'jump-game', title: { vi: 'Trò chơi nhảy bước (Jump Game)', en: 'Jump Game' }, difficulty: 'Medium', tags: ['Greedy', 'DP'], acceptance: 40, xp: 90 },
  { id: 45, slug: 'unique-paths', title: { vi: 'Đếm số đường đi trên lưới', en: 'Unique Paths' }, difficulty: 'Medium', tags: ['DP', 'Math'], acceptance: 65, xp: 90 },
  { id: 46, slug: 'minimum-path-sum', title: { vi: 'Đường đi có tổng nhỏ nhất trên lưới', en: 'Minimum Path Sum' }, difficulty: 'Medium', tags: ['DP', 'Matrix'], acceptance: 64, xp: 95 },
  { id: 47, slug: 'word-search', title: { vi: 'Tìm từ trên bảng chữ cái', en: 'Word Search' }, difficulty: 'Medium', tags: ['Backtracking', 'Matrix'], acceptance: 42, xp: 100 },
  { id: 48, slug: 'validate-bst', title: { vi: 'Kiểm tra cây nhị phân tìm kiếm (BST)', en: 'Validate Binary Search Tree' }, difficulty: 'Medium', tags: ['Trees', 'DFS'], acceptance: 33, xp: 95 },
  { id: 49, slug: 'kth-largest-element', title: { vi: 'Phần tử lớn thứ K trong mảng', en: 'Kth Largest Element in an Array' }, difficulty: 'Medium', tags: ['Heap', 'Sorting'], acceptance: 67, xp: 95 },
  { id: 50, slug: 'top-k-frequent-elements', title: { vi: 'K phần tử xuất hiện nhiều nhất', en: 'Top K Frequent Elements' }, difficulty: 'Medium', tags: ['Hash Map', 'Heap'], acceptance: 64, xp: 90 },
  { id: 51, slug: 'course-schedule', title: { vi: 'Sắp xếp lịch học (Course Schedule)', en: 'Course Schedule' }, difficulty: 'Medium', tags: ['Graphs', 'BFS', 'DFS'], acceptance: 47, xp: 105 },
  { id: 52, slug: 'product-of-array-except-self', title: { vi: 'Tích của mảng ngoại trừ chính nó', en: 'Product of Array Except Self' }, difficulty: 'Medium', tags: ['Arrays', 'Prefix Sum'], acceptance: 66, xp: 95 },
  { id: 53, slug: 'house-robber', title: { vi: 'Kẻ trộm thông thái (House Robber)', en: 'House Robber' }, difficulty: 'Medium', tags: ['DP'], acceptance: 51, xp: 90 },
  { id: 54, slug: 'number-of-provinces', title: { vi: 'Đếm số cụm tỉnh liên thông', en: 'Number of Provinces' }, difficulty: 'Medium', tags: ['Graphs', 'Union Find'], acceptance: 66, xp: 95 },
  { id: 55, slug: 'decode-ways', title: { vi: 'Số cách giải mã chuỗi số', en: 'Decode Ways' }, difficulty: 'Medium', tags: ['DP', 'Strings'], acceptance: 35, xp: 100 },
  { id: 56, slug: 'trapping-rain-water', title: { vi: 'Hứng nước mưa (Trapping Rain Water)', en: 'Trapping Rain Water' }, difficulty: 'Hard', tags: ['Two Pointers', 'Stack'], acceptance: 62, xp: 180 },
  { id: 57, slug: 'n-queens', title: { vi: 'Bài toán N Quân Hậu (N-Queens)', en: 'N-Queens' }, difficulty: 'Hard', tags: ['Backtracking'], acceptance: 68, xp: 190 },
  { id: 58, slug: 'merge-k-sorted-lists', title: { vi: 'Trộn K danh sách liên kết đã sắp xếp', en: 'Merge k Sorted Lists' }, difficulty: 'Hard', tags: ['Heap', 'Linked List'], acceptance: 53, xp: 175 },
  { id: 59, slug: 'edit-distance', title: { vi: 'Khoảng cách chỉnh sửa chuỗi (Edit Distance)', en: 'Edit Distance' }, difficulty: 'Hard', tags: ['DP', 'Strings'], acceptance: 57, xp: 185 },
  { id: 60, slug: 'first-missing-positive', title: { vi: 'Số nguyên dương nhỏ nhất còn thiếu', en: 'First Missing Positive' }, difficulty: 'Hard', tags: ['Arrays', 'Hash Map'], acceptance: 38, xp: 190 },
  { id: 61, slug: 'longest-valid-parentheses', title: { vi: 'Chuỗi ngoặc hợp lệ dài nhất', en: 'Longest Valid Parentheses' }, difficulty: 'Hard', tags: ['Stack', 'DP'], acceptance: 34, xp: 195 },
  { id: 62, slug: 'regular-expression-matching', title: { vi: 'Khớp biểu thức chính quy (Regex Matching)', en: 'Regular Expression Matching' }, difficulty: 'Hard', tags: ['DP', 'Recursion'], acceptance: 28, xp: 200 },
  { id: 63, slug: 'sliding-window-maximum', title: { vi: 'Giá trị lớn nhất trên cửa sổ trượt', en: 'Sliding Window Maximum' }, difficulty: 'Hard', tags: ['Monotonic Stack', 'Sliding Window'], acceptance: 47, xp: 190 },
  { id: 64, slug: 'serialize-deserialize-binary-tree', title: { vi: 'Tuần tự hóa và giải tuần tự hóa cây nhị phân', en: 'Serialize and Deserialize Binary Tree' }, difficulty: 'Hard', tags: ['Trees', 'Design'], acceptance: 57, xp: 185 },
  { id: 65, slug: 'largest-rectangle-in-histogram', title: { vi: 'Hình chữ nhật lớn nhất trong biểu đồ cột', en: 'Largest Rectangle in Histogram' }, difficulty: 'Hard', tags: ['Stack', 'Monotonic Stack'], acceptance: 45, xp: 195 }
]

/**
 * Languages the judge can grade (it calls a `solve(...)` function). C++17/Java need a typed
 * per-problem harness that does not exist yet, so they are not offered in the editor.
 */
export const SUPPORTED_LANGUAGES = ['Python 3', 'JavaScript'] as const
export type CodeLanguage = (typeof SUPPORTED_LANGUAGES)[number]

/** Returns a supported language, falling back to Python 3 for unknown/legacy saved values. */
export function toSupportedLanguage(value: unknown): CodeLanguage {
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(String(value))
    ? (value as CodeLanguage)
    : 'Python 3'
}

export const starter: Record<CodeLanguage, string> = {
  'Python 3': `class Solution:\n    def solve(self, nums, target=None):\n        # Write your solution here\n        pass`,
  'JavaScript': `function solve(nums, target) {\n  // Write your solution here\n}`,
}

export const problemDetails: Record<string, ProblemDetail> = {
  'hello-world': {
    summary: {
      vi: 'Trả về chuỗi lời chào chính thức của đấu trường "Hello, CodeCampus!" để kiểm tra môi trường biên dịch và thực thi của bạn.',
      en: 'Return the official arena greeting string "Hello, CodeCampus!" to verify your execution environment.',
    },
    note: {
      vi: 'Không cần thư viện bên ngoài. Hãy tập trung vào cú pháp hàm trả về chuỗi ký tự chuẩn.',
      en: 'No external libraries are needed. Focus on clean function return syntax.',
    },
    ex1: 'Input: ()\nOutput: "Hello, CodeCampus!"',
    ex2: 'Input: (user = "Alex")\nOutput: "Hello, CodeCampus!"',
    constraints: {
      vi: ['Giới hạn thời gian: 1000 ms', 'Giới hạn bộ nhớ: 256 MB', 'Độ phức tạp thời gian & bộ nhớ: O(1).'],
      en: ['Time Limit: 1000 ms', 'Memory Limit: 256 MB', 'O(1) time & space complexity.'],
    },
    hint: {
      vi: 'Trả về trực tiếp hằng chuỗi "Hello, CodeCampus!" từ hàm của bạn.',
      en: 'Return a string literal directly from your function.',
    },
  },
  'two-sum': {
    summary: {
      vi: 'Cho một mảng số nguyên nums và một số nguyên target, hãy trả về chỉ số (index) của hai phần tử sao cho tổng của chúng bằng target.',
      en: 'Given an array of integers nums and an integer target, return the indices of two numbers whose sum equals the target.',
    },
    note: {
      vi: 'Bạn có thể giả định mỗi bộ dữ liệu đầu vào có đúng một nghiệm duy nhất, và không được sử dụng cùng một phần tử hai lần. Có thể trả về cặp chỉ số theo bất kỳ thứ tự nào.',
      en: 'You may assume each input has exactly one solution, and the same element cannot be used twice. Return the answer in any order.',
    },
    ex1: 'Input: nums = [2, 7, 11, 15], target = 9\nOutput: [0, 1]',
    ex2: 'Input: nums = [3, 2, 4], target = 6\nOutput: [1, 2]',
    constraints: {
      vi: ['2 ≤ nums.length ≤ 10⁴', '-10⁹ ≤ nums[i], target ≤ 10⁹', 'Chỉ tồn tại duy nhất một đáp án hợp lệ.'],
      en: ['2 ≤ nums.length ≤ 10⁴', '-10⁹ ≤ nums[i], target ≤ 10⁹', 'Only one valid answer exists.'],
    },
    hint: {
      vi: 'Sử dụng Bảng băm (Hash Map) để lưu từng số đã duyệt cùng chỉ số của nó, giúp bạn kiểm tra phần bù (target - nums[i]) trong thời gian O(1).',
      en: 'Use a Hash Map to store each visited number and its index so you can check (target - nums[i]) in O(1) time.',
    },
  },
  'valid-parentheses': {
    summary: {
      vi: 'Cho một chuỗi s chỉ chứa các ký tự "(", ")", "{", "}", "[" và "]", hãy xác định xem chuỗi ngoặc đầu vào có hợp lệ hay không.',
      en: 'Given a string s containing just the characters "(", ")", "{", "}", "[" and "]", determine if the input string is valid.',
    },
    note: {
      vi: 'Mỗi dấu ngoặc mở phải được đóng bởi đúng loại ngoặc tương ứng và theo đúng thứ tự vào sau ra trước (LIFO).',
      en: 'Open brackets must be closed by the same type of brackets and in the correct LIFO order.',
    },
    ex1: 'Input: s = "()[]{}"\nOutput: true',
    ex2: 'Input: s = "(]"\nOutput: false',
    constraints: {
      vi: ['1 ≤ s.length ≤ 10⁴', 'Chuỗi s chỉ bao gồm các ký tự ngoặc: ()[]{}'],
      en: ['1 ≤ s.length ≤ 10⁴', 's consists of parentheses only: ()[]{}'],
    },
    hint: {
      vi: 'Đẩy các dấu ngoặc mở vào Ngăn xếp (Stack) và lấy ra (pop) khi gặp dấu ngoặc đóng để đối chiếu.',
      en: 'Push opening brackets onto a Stack and pop when matching a closing bracket.',
    },
  },
  'maximum-subarray': {
    summary: {
      vi: 'Cho một mảng số nguyên nums, hãy tìm mảng con liên tiếp (không rỗng) có tổng lớn nhất và trả về giá trị tổng đó.',
      en: 'Given an integer array nums, find the contiguous non-empty subarray with the largest sum, and return its sum.',
    },
    note: {
      vi: 'Hãy hướng tới độ phức tạp thời gian O(n) bằng công thức quy hoạch động Kadane.',
      en: 'Try achieving O(n) time complexity using Kadane’s dynamic programming transition.',
    },
    ex1: 'Input: nums = [-2,1,-3,4,-1,2,1,-5,4]\nOutput: 6',
    ex2: 'Input: nums = [5,4,-1,7,8]\nOutput: 23',
    constraints: {
      vi: ['1 ≤ nums.length ≤ 10⁵', '-10⁴ ≤ nums[i] ≤ 10⁴'],
      en: ['1 ≤ nums.length ≤ 10⁵', '-10⁴ ≤ nums[i] ≤ 10⁴'],
    },
    hint: {
      vi: 'Duy trì biến running_sum = max(nums[i], running_sum + nums[i]) tại mỗi vị trí khi duyệt mảng.',
      en: 'Maintain running_sum = max(nums[i], running_sum + nums[i]) at each index.',
    },
  },
}
