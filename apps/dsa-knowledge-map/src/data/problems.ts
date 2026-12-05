export type Problem = {
  id: string;
  leetcodeId: number;
  slug: string;
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  pattern: string;
  variant: string;
  topics: string[];
  methodName: string;
  input: string;
  code: string;
  sourceUrl: string;
  explanation: string;
};

export const problems: Problem[] = [
  {
    id: "lc-1",
    leetcodeId: 1,
    slug: "two-sum",
    title: "Two Sum",
    difficulty: "Easy",
    pattern: "Hashing",
    variant: "Complement Lookup",
    topics: ["Array", "Hash Table"],
    methodName: "twoSum",
    input: "[[2, 7, 11, 15], 9]",
    code: "class Solution:\n    def twoSum(self, nums: List[int], target: int) -> List[int]:\n        \"\"\"\n        We use a dictionary to keep track of the numbers we've seen so far and their indices.\n        Then we go through the list and for each number, we check if it's in the dictionary.\n        If it is, that means we've seen it before and its complement (target - number) is in the dictionary as well.\n        So we return the indices of the two numbers that sum up to the target.\n        If we don't find a match, we add the number to the dictionary and keep going.\n        \"\"\"\n\n        lookup = {}\n        for i,n in enumerate(nums):\n            # Check if we've seen the number before and if its complement is in the dictionary\n            if target-n in lookup:\n                # Return the indices of the two numbers that sum up to the target\n                return [lookup[target-n],i]\n            # If we haven't seen it before, add it to the dictionary\n            lookup[n]=i\n        # If we don't find a match, return an empty list\n        return []\n        \n        \n",
    sourceUrl: "https://github.com/rishi9504/Leetcode/blob/main/0001-two-sum/solution.py",
    explanation:
      "For each value, look for the complement needed to reach the target. Store the current value only after checking, so the same array element cannot be used twice."
  }
];