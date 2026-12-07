const express = require('express')
const app = express()

app.use(express.json())

const students = [
    { id: 1, name: "test_user1", dept: "AIDS" },
    { id: 2, name: "test_user2", dept: "AIDS" },
    { id: 3, name: "test_user3", dept: "AIML" },
    { id: 4, name: "test_user4", dept: "AIML" },
]

app.get('/getStudents/', (req, res) => {
    res.status(200).json({
        success: true,
        data: students
    })
})

app.get('/getStudents/:id', (req, res) => {
    const student = students.find((s) => (s.id == Number(req.params.id)))

    if (!student) {
        return res.status(200).json({
            success: false,
            data: student
        })
    }

    res.status(200).json({
        success: true,
        data: student
    })
})

module.exports = app