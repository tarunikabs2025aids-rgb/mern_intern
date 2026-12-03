
const openrouter = require('../Config/openRouter');

const askAi = async (req, res) => {
    try {
        const { prompt } = req.body;
        if (typeof prompt !== 'string' || !prompt.trim()) {
            return res.status(400).json({ message: 'A prompt is required' });
        }
        if (prompt.length > 2000) {
            return res.status(400).json({ message: 'Prompt must be 2000 characters or fewer' });
        }

        const response = await openrouter.chat.completions.create({
            model: 'nvidia/nemotron-3-ultra-550b-a55b:free',
            messages: [
                {
                    role: "user",
                    content: prompt.trim()
                }
            ],
            max_tokens: 1000
        });

        const answer = response.choices[0].message.content;

        res.status(200).json({ answer });

    } catch (error) {
        console.error("AI Error:", error);

        res.status(500).json({
            message: "AI service failed",
            error: error.message
        });
    }
};

module.exports = { askAi };
