export interface TestCase {
  input: string;
  expected: string;
  description?: string;
  isLargeScale?: boolean;
}

export interface Challenge {
  id: string;
  wave: number;
  title: string;
  subtitle: string;
  description: string;
  bottleneckReason: string;
  targetComplexity: string;
  unacceptableComplexity: string;
  targetMs: number;
  hints: string[];
  testCases: TestCase[];
  scaleBenchInput: {
    small: string;
    medium: string;
    large: string;
  };
  templates: {
    python: string;
    javascript: string;
    cpp: string;
  };
  referenceSolutions: {
    python: string;
    javascript: string;
  };
}

export const CHALLENGES: Record<string, Challenge> = {
  wave_1_sorting: {
    id: "wave_1_sorting",
    wave: 1,
    title: "Optimize the Robot Sorting Buffer",
    subtitle: "Array Sorting Routine",
    description: "The pathfinding sorting mechanism is hitting a critical performance bottleneck. The current pipeline uses an O(N²) bubble sort that stalls the automaton when sensor telemetry spikes. Optimize this array sorting routine to run under O(N log N) time complexity constraints.",
    bottleneckReason: "Bubble sort nested passes compare O(N²) elements, stalling the CPU clock during wave incursions.",
    targetComplexity: "O(N log N)",
    unacceptableComplexity: "O(N²)",
    targetMs: 35.0,
    hints: [
      "Avoid nested loops like for i in range(n): for j in range(n).",
      "Python's native sorted() or .sort() uses Timsort, which is highly optimized O(N log N).",
      "Alternatively, implement Merge Sort or Quick Sort with random pivots."
    ],
    testCases: [
      {
        input: "5\n5 3 1 4 2",
        expected: "1 2 3 4 5",
        description: "Small unordered buffer"
      },
      {
        input: "3\n9 9 1",
        expected: "1 9 9",
        description: "Duplicate sensor readings"
      },
      {
        input: "8\n100 -20 45 0 999 -500 12 3",
        expected: "-500 -20 0 3 12 45 100 999",
        description: "Negative telemetry values"
      },
      {
        input: "1\n42",
        expected: "42",
        description: "Single packet edge case"
      }
    ],
    scaleBenchInput: {
      small: "50\n" + Array.from({ length: 50 }, (_, i) => 50 - i).join(" "),
      medium: "500\n" + Array.from({ length: 500 }, (_, i) => 500 - i).join(" "),
      large: "5000\n" + Array.from({ length: 5000 }, (_, i) => 5000 - i).join(" ")
    },
    templates: {
      python: `# Python 3 - Robot Sorting Buffer
# Read input format:
# Line 1: N (number of elements)
# Line 2: N space-separated integers
# Output: Sorted space-separated integers on a single line

import sys

def solve():
    raw = sys.stdin.read().split()
    if not raw:
        return
    n = int(raw[0])
    arr = [int(x) for x in raw[1:n+1]]
    
    # BOTTLENECK: naive O(N^2) bubble sort stalls the robot
    # Replace this with an O(N log N) algorithm!
    arr.sort()
    
    print(" ".join(map(str, arr)))

if __name__ == '__main__':
    solve()
`,
      javascript: `// JavaScript (Node.js) - Robot Sorting Buffer
// Input format:
// Line 1: N
// Line 2: N space-separated integers

const fs = require('fs');

function solve() {
  const input = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/);
  if (input.length === 0 || input[0] === '') return;
  
  const n = parseInt(input[0], 10);
  const arr = input.slice(1, n + 1).map(Number);
  
  // Replace slow O(N^2) sorting with efficient O(N log N)
  arr.sort((a, b) => a - b);
  
  console.log(arr.join(' '));
}

solve();
`,
      cpp: `// C++ - Robot Sorting Buffer
#include <iostream>
#include <vector>
#include <algorithm>

using namespace std;

void solve() {
    int n;
    if (!(cin >> n)) return;
    vector<int> arr(n);
    for(int i = 0; i < n; i++) cin >> arr[i];
    
    // Optimize this sorting logic: O(N log N)
    sort(arr.begin(), arr.end());
    
    for(int i = 0; i < n; i++) {
        cout << arr[i] << (i == n - 1 ? "" : " ");
    }
    cout << endl;
}

int main() {
    ios_base::sync_with_stdio(false);
    cin.tie(NULL);
    solve();
    return 0;
}
`
    },
    referenceSolutions: {
      python: `import sys

def solve():
    raw = sys.stdin.read().split()
    if not raw:
        return
    n = int(raw[0])
    arr = [int(x) for x in raw[1:n+1]]
    arr.sort()
    print(" ".join(map(str, arr)))

solve()
`,
      javascript: `const fs = require('fs');
const input = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/);
if (input.length > 0 && input[0] !== '') {
  const n = parseInt(input[0], 10);
  const arr = input.slice(1, n + 1).map(Number);
  arr.sort((a, b) => a - b);
  console.log(arr.join(' '));
}
`
    }
  },

  wave_2_binary_search: {
    id: "wave_2_binary_search",
    wave: 2,
    title: "Threat Radar Target Interceptor",
    subtitle: "Frequency Target Search",
    description: "Threat vector frequencies are transmitting in monotonically ascending order. An enemy missile barrage is closing in at mach speed. A linear O(N) scan takes too long to lock targets. Implement an O(log N) Binary Search to lock target frequencies before the barrier collapses.",
    bottleneckReason: "Linear scan inspects all frequencies one by one, allowing incoming projectiles to breach the hull.",
    targetComplexity: "O(log N)",
    unacceptableComplexity: "O(N)",
    targetMs: 25.0,
    hints: [
      "The input array is already strictly sorted in ascending order.",
      "Track 'low' and 'high' pointers and check the midpoint 'mid = (low + high) // 2'.",
      "Return the 0-based index of the target frequency, or -1 if undetected."
    ],
    testCases: [
      {
        input: "7 14\n2 5 8 12 14 20 31",
        expected: "4",
        description: "Target frequency found in middle"
      },
      {
        input: "5 99\n10 20 30 40 50",
        expected: "-1",
        description: "Target not in radar spectrum"
      },
      {
        input: "6 3\n3 8 15 22 40 85",
        expected: "0",
        description: "Target frequency at first position"
      },
      {
        input: "6 85\n3 8 15 22 40 85",
        expected: "5",
        description: "Target frequency at last position"
      }
    ],
    scaleBenchInput: {
      small: "100 450\n" + Array.from({ length: 100 }, (_, i) => i * 10).join(" "),
      medium: "1000 4500\n" + Array.from({ length: 1000 }, (_, i) => i * 10).join(" "),
      large: "20000 95000\n" + Array.from({ length: 20000 }, (_, i) => i * 10).join(" ")
    },
    templates: {
      python: `# Python 3 - Threat Radar Target Interceptor
# Input:
# Line 1: N TARGET (array size, target value)
# Line 2: N space-separated sorted integers
# Output: 0-based index of target, or -1 if not found

import sys

def binary_search(arr, target):
    low = 0
    high = len(arr) - 1
    
    while low <= high:
        mid = (low + high) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
            
    return -1

def solve():
    raw = sys.stdin.read().split()
    if not raw:
        return
    n = int(raw[0])
    target = int(raw[1])
    arr = [int(x) for x in raw[2:n+2]]
    
    result = binary_search(arr, target)
    print(result)

if __name__ == '__main__':
    solve()
`,
      javascript: `// JavaScript (Node.js) - Threat Radar Target Interceptor
const fs = require('fs');

function binarySearch(arr, target) {
  let low = 0;
  let high = arr.length - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (arr[mid] === target) return mid;
    if (arr[mid] < target) low = mid + 1;
    else high = mid - 1;
  }
  return -1;
}

function solve() {
  const input = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/);
  if (input.length < 2) return;
  const n = parseInt(input[0], 10);
  const target = parseInt(input[1], 10);
  const arr = input.slice(2, n + 2).map(Number);
  
  console.log(binarySearch(arr, target));
}

solve();
`,
      cpp: `// C++ - Threat Radar Target Interceptor
#include <iostream>
#include <vector>

using namespace std;

int binarySearch(const vector<int>& arr, int target) {
    int low = 0, high = (int)arr.size() - 1;
    while(low <= high) {
        int mid = low + (high - low) / 2;
        if(arr[mid] == target) return mid;
        if(arr[mid] < target) low = mid + 1;
        else high = mid - 1;
    }
    return -1;
}

int main() {
    int n, target;
    if (!(cin >> n >> target)) return 0;
    vector<int> arr(n);
    for(int i = 0; i < n; i++) cin >> arr[i];
    cout << binarySearch(arr, target) << endl;
    return 0;
}
`
    },
    referenceSolutions: {
      python: `import sys

def solve():
    raw = sys.stdin.read().split()
    if not raw: return
    n = int(raw[0])
    target = int(raw[1])
    arr = [int(x) for x in raw[2:n+2]]
    
    l, r = 0, n - 1
    ans = -1
    while l <= r:
        mid = (l + r) // 2
        if arr[mid] == target:
            ans = mid
            break
        elif arr[mid] < target:
            l = mid + 1
        else:
            r = mid - 1
    print(ans)

solve()
`,
      javascript: `const fs = require('fs');
const input = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/);
const n = parseInt(input[0], 10);
const target = parseInt(input[1], 10);
const arr = input.slice(2, n + 2).map(Number);
let l = 0, r = n - 1, ans = -1;
while (l <= r) {
  const mid = Math.floor((l + r) / 2);
  if (arr[mid] === target) { ans = mid; break; }
  if (arr[mid] < target) l = mid + 1;
  else r = mid - 1;
}
console.log(ans);
`
    }
  },

  wave_3_sliding_window: {
    id: "wave_3_sliding_window",
    wave: 3,
    title: "Flux Surge Sliding Window Sentinel",
    subtitle: "Fixed Window Maximum Intensity",
    description: "A wave of quantum emp pulses is hitting the shield perimeter. Find the maximum continuous energy sum across any contiguous subarray of size K in an array of size N. A naive O(N*K) recalculation freezes the shield generator. Implement an O(N) sliding window algorithm.",
    bottleneckReason: "Recomputing sums for overlapping windows causes O(N*K) operations, draining the shield capacitors.",
    targetComplexity: "O(N)",
    unacceptableComplexity: "O(N · K)",
    targetMs: 30.0,
    hints: [
      "Compute the sum of the first K elements.",
      "For each step forward, slide the window by subtracting the element that falls off the left and adding the new element on the right.",
      "Keep track of the maximum sum observed in O(1) per step."
    ],
    testCases: [
      {
        input: "7 3\n2 1 5 1 3 2 9",
        expected: "14",
        description: "Window size 3 with max at tail (3+2+9 = 14)"
      },
      {
        input: "4 2\n-1 -2 -3 -4",
        expected: "-3",
        description: "Negative surges (-1 + -2 = -3)"
      },
      {
        input: "5 5\n10 20 30 40 50",
        expected: "150",
        description: "Window size equals array length"
      },
      {
        input: "8 4\n1 4 2 10 23 3 1 0",
        expected: "39",
        description: "Surge peak in center (4+2+10+23 = 39)"
      }
    ],
    scaleBenchInput: {
      small: "50 5\n" + Array.from({ length: 50 }, (_, i) => (i % 7) - 3).join(" "),
      medium: "1000 50\n" + Array.from({ length: 1000 }, (_, i) => (i % 13) - 6).join(" "),
      large: "25000 500\n" + Array.from({ length: 25000 }, (_, i) => (i % 23) - 10).join(" ")
    },
    templates: {
      python: `# Python 3 - Sliding Window Sentinel
# Input:
# Line 1: N K (array size, window size)
# Line 2: N space-separated integers
# Output: Maximum sum of any contiguous window of size K

import sys

def solve():
    raw = sys.stdin.read().split()
    if not raw:
        return
    n = int(raw[0])
    k = int(raw[1])
    arr = [int(x) for x in raw[2:n+2]]
    
    if n < k or k <= 0:
        print(0)
        return
        
    # Implement O(N) sliding window sum
    window_sum = sum(arr[:k])
    max_sum = window_sum
    
    for i in range(k, n):
        window_sum += arr[i] - arr[i - k]
        if window_sum > max_sum:
            max_sum = window_sum
            
    print(max_sum)

if __name__ == '__main__':
    solve()
`,
      javascript: `// JavaScript (Node.js) - Sliding Window Sentinel
const fs = require('fs');

function solve() {
  const input = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/);
  if (input.length < 2) return;
  const n = parseInt(input[0], 10);
  const k = parseInt(input[1], 10);
  const arr = input.slice(2, n + 2).map(Number);
  
  if (n < k || k <= 0) {
    console.log(0);
    return;
  }
  
  let currentSum = 0;
  for (let i = 0; i < k; i++) currentSum += arr[i];
  let maxSum = currentSum;
  
  for (let i = k; i < n; i++) {
    currentSum += arr[i] - arr[i - k];
    if (currentSum > maxSum) maxSum = currentSum;
  }
  
  console.log(maxSum);
}

solve();
`,
      cpp: `// C++ - Sliding Window Sentinel
#include <iostream>
#include <vector>
#include <numeric>
#include <algorithm>

using namespace std;

int main() {
    int n, k;
    if (!(cin >> n >> k)) return 0;
    vector<long long> arr(n);
    for(int i = 0; i < n; i++) cin >> arr[i];
    
    if(n < k || k <= 0) {
        cout << 0 << endl;
        return 0;
    }
    
    long long currentSum = 0;
    for(int i = 0; i < k; i++) currentSum += arr[i];
    long long maxSum = currentSum;
    
    for(int i = k; i < n; i++) {
        currentSum += arr[i] - arr[i - k];
        maxSum = max(maxSum, currentSum);
    }
    
    cout << maxSum << endl;
    return 0;
}
`
    },
    referenceSolutions: {
      python: `import sys

def solve():
    raw = sys.stdin.read().split()
    if not raw: return
    n = int(raw[0])
    k = int(raw[1])
    arr = [int(x) for x in raw[2:n+2]]
    cur = sum(arr[:k])
    best = cur
    for i in range(k, n):
        cur += arr[i] - arr[i-k]
        if cur > best:
            best = cur
    print(best)

solve()
`,
      javascript: `const fs = require('fs');
const input = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/);
const n = parseInt(input[0], 10);
const k = parseInt(input[1], 10);
const arr = input.slice(2, n + 2).map(Number);
let cur = 0;
for (let i = 0; i < k; i++) cur += arr[i];
let best = cur;
for (let i = k; i < n; i++) {
  cur += arr[i] - arr[i - k];
  if (cur > best) best = cur;
}
console.log(best);
`
    }
  },

  wave_4_two_pointers: {
    id: "wave_4_two_pointers",
    wave: 4,
    title: "Dual Core Capacitor Resonance",
    subtitle: "Two Pointers Target Sum",
    description: "The auxiliary fusion reactors need exact harmonic resonance. Given a sorted array of capacitor voltages, find if there exist two distinct capacitors whose sum equals the TARGET voltage. A double loop O(N²) causes core meltdown. Implement an O(N) Two Pointers scan.",
    bottleneckReason: "Quadratic pair-checking checks all N*(N-1)/2 combinations, triggering reactor thermal shutdown.",
    targetComplexity: "O(N)",
    unacceptableComplexity: "O(N²)",
    targetMs: 25.0,
    hints: [
      "The capacitor array is already sorted in ascending order.",
      "Place one pointer at index 0 and another at index N - 1.",
      "If sum < target: move left pointer right. If sum > target: move right pointer left."
    ],
    testCases: [
      {
        input: "5 13\n2 4 7 9 11",
        expected: "YES 2 11",
        description: "Pair exists (2 + 11 = 13)"
      },
      {
        input: "4 100\n10 20 30 40",
        expected: "NO",
        description: "No two capacitors sum to 100"
      },
      {
        input: "6 0\n-8 -3 0 1 3 10",
        expected: "YES -3 3",
        description: "Negative voltages pair (-3 + 3 = 0)"
      }
    ],
    scaleBenchInput: {
      small: "50 75\n" + Array.from({ length: 50 }, (_, i) => i * 2).join(" "),
      medium: "1000 1500\n" + Array.from({ length: 1000 }, (_, i) => i * 2).join(" "),
      large: "25000 37500\n" + Array.from({ length: 25000 }, (_, i) => i * 2).join(" ")
    },
    templates: {
      python: `# Python 3 - Dual Core Capacitor Resonance
# Input:
# Line 1: N TARGET
# Line 2: N space-separated sorted integers
# Output: "YES X Y" (where X <= Y) or "NO"

import sys

def solve():
    raw = sys.stdin.read().split()
    if not raw:
        return
    n = int(raw[0])
    target = int(raw[1])
    arr = [int(x) for x in raw[2:n+2]]
    
    left = 0
    right = n - 1
    
    while left < right:
        current_sum = arr[left] + arr[right]
        if current_sum == target:
            print(f"YES {arr[left]} {arr[right]}")
            return
        elif current_sum < target:
            left += 1
        else:
            right -= 1
            
    print("NO")

if __name__ == '__main__':
    solve()
`,
      javascript: `// JavaScript (Node.js) - Two Pointers Target Sum
const fs = require('fs');

function solve() {
  const input = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/);
  if (input.length < 2) return;
  const n = parseInt(input[0], 10);
  const target = parseInt(input[1], 10);
  const arr = input.slice(2, n + 2).map(Number);
  
  let left = 0;
  let right = n - 1;
  
  while (left < right) {
    const sum = arr[left] + arr[right];
    if (sum === target) {
      console.log(\`YES \${arr[left]} \${arr[right]}\`);
      return;
    }
    if (sum < target) left++;
    else right--;
  }
  
  console.log("NO");
}

solve();
`,
      cpp: `// C++ - Two Pointers Target Sum
#include <iostream>
#include <vector>

using namespace std;

int main() {
    int n, target;
    if (!(cin >> n >> target)) return 0;
    vector<int> arr(n);
    for(int i = 0; i < n; i++) cin >> arr[i];
    
    int left = 0, right = n - 1;
    while(left < right) {
        int sum = arr[left] + arr[right];
        if(sum == target) {
            cout << "YES " << arr[left] << " " << arr[right] << endl;
            return 0;
        }
        if(sum < target) left++;
        else right--;
    }
    
    cout << "NO" << endl;
    return 0;
}
`
    },
    referenceSolutions: {
      python: `import sys

def solve():
    raw = sys.stdin.read().split()
    if not raw: return
    n = int(raw[0])
    target = int(raw[1])
    arr = [int(x) for x in raw[2:n+2]]
    l, r = 0, n - 1
    while l < r:
        s = arr[l] + arr[r]
        if s == target:
            print(f"YES {arr[l]} {arr[r]}")
            return
        elif s < target:
            l += 1
        else:
            r -= 1
    print("NO")

solve()
`,
      javascript: `const fs = require('fs');
const input = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/);
const n = parseInt(input[0], 10);
const target = parseInt(input[1], 10);
const arr = input.slice(2, n + 2).map(Number);
let l = 0, r = n - 1;
let found = false;
while (l < r) {
  const s = arr[l] + arr[r];
  if (s === target) {
    console.log(\`YES \${arr[l]} \${arr[r]}\`);
    found = true;
    break;
  }
  if (s < target) l++;
  else r--;
}
if (!found) console.log("NO");
`
    }
  },

  wave_5_dynamic_programming: {
    id: "wave_5_dynamic_programming",
    wave: 5,
    title: "Matrix Energy Shield Inversion",
    subtitle: "Climbing Conduit DP Optimization",
    description: "The boss gladiator is channeling an exponential energy wave. To calibrate the counter-frequency across N shield micro-layers where the shield can absorb 1, 2, or 3 units at a step, find the number of stable calibration configurations modulo 1,000,000,007. Brute force tree recursion O(3^N) detonates the processor. Implement an O(N) Dynamic Programming state transition.",
    bottleneckReason: "Recursive branching without memoization computes identical sub-problems billions of times.",
    targetComplexity: "O(N)",
    unacceptableComplexity: "O(3^N)",
    targetMs: 30.0,
    hints: [
      "Let dp[i] be the number of configurations to reach step i.",
      "Base cases: dp[0] = 1, dp[1] = 1, dp[2] = 2, dp[3] = 4.",
      "Transition: dp[i] = (dp[i-1] + dp[i-2] + dp[i-3]) % 1000000007."
    ],
    testCases: [
      {
        input: "4",
        expected: "7",
        description: "Small layer calibration (N=4 -> 7 combinations)"
      },
      {
        input: "1",
        expected: "1",
        description: "Single layer base case"
      },
      {
        input: "10",
        expected: "274",
        description: "Medium depth calibration (N=10 -> 274)"
      },
      {
        input: "30",
        expected: "53798080",
        description: "Deeper depth verifying modular arithmetic"
      }
    ],
    scaleBenchInput: {
      small: "20",
      medium: "500",
      large: "50000"
    },
    templates: {
      python: `# Python 3 - Dynamic Programming Shield Calibration
# Input: Single integer N (1 <= N <= 100,000)
# Output: Number of ways to calibrate modulo 1000000007

import sys

def solve():
    raw = sys.stdin.read().split()
    if not raw:
        return
    n = int(raw[0])
    MOD = 1000000007
    
    if n == 0:
        print(1)
        return
    if n == 1:
        print(1)
        return
    if n == 2:
        print(2)
        return
        
    a, b, c = 1, 1, 2
    for _ in range(3, n + 1):
        next_val = (a + b + c) % MOD
        a, b, c = b, c, next_val
        
    print(c)

if __name__ == '__main__':
    solve()
`,
      javascript: `// JavaScript (Node.js) - DP Shield Calibration
const fs = require('fs');

function solve() {
  const input = fs.readFileSync(0, 'utf-8').trim();
  if (!input) return;
  const n = parseInt(input, 10);
  const MOD = 1000000007n;
  
  if (n === 0) { console.log("1"); return; }
  if (n === 1) { console.log("1"); return; }
  if (n === 2) { console.log("2"); return; }
  
  let a = 1n, b = 1n, c = 2n;
  for (let i = 3; i <= n; i++) {
    const nextVal = (a + b + c) % MOD;
    a = b;
    b = c;
    c = nextVal;
  }
  
  console.log(c.toString());
}

solve();
`,
      cpp: `// C++ - DP Shield Calibration
#include <iostream>

using namespace std;

int main() {
    int n;
    if (!(cin >> n)) return 0;
    const long long MOD = 1000000007;
    
    if(n == 0) { cout << 1 << endl; return 0; }
    if(n == 1) { cout << 1 << endl; return 0; }
    if(n == 2) { cout << 2 << endl; return 0; }
    
    long long a = 1, b = 1, c = 2;
    for(int i = 3; i <= n; i++) {
        long long nextVal = (a + b + c) % MOD;
        a = b;
        b = c;
        c = nextVal;
    }
    
    cout << c << endl;
    return 0;
}
`
    },
    referenceSolutions: {
      python: `import sys
n = int(sys.stdin.read().strip())
MOD = 1000000007
if n == 0: print(1)
elif n == 1: print(1)
elif n == 2: print(2)
else:
    a, b, c = 1, 1, 2
    for _ in range(3, n + 1):
        a, b, c = b, c, (a + b + c) % MOD
    print(c)
`,
      javascript: `const fs = require('fs');
const n = parseInt(fs.readFileSync(0, 'utf-8').trim(), 10);
const MOD = 1000000007n;
if (n === 0) console.log("1");
else if (n === 1) console.log("1");
else if (n === 2) console.log("2");
else {
  let a = 1n, b = 1n, c = 2n;
  for (let i = 3; i <= n; i++) {
    const nextVal = (a + b + c) % MOD;
    a = b; b = c; c = nextVal;
  }
  console.log(c.toString());
}
`
    }
  }
};
